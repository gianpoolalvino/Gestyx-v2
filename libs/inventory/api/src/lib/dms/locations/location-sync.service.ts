import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SyncLockService, SyncRunService, SyncTrigger } from '@gestyx/api-dms';
import type { LocationSyncResult } from '@gestyx/contracts-inventory';
import { LocationEntity } from '../../locations/location.entity';
import { WarehouseEntity } from '../../warehouses/warehouse.entity';
import { LocationSource } from './location-source';

/** Nombre con el que esta sincronización queda anotada en `sync_runs`. */
const RESOURCE = 'locations';

@Injectable()
export class LocationSyncService {
    private readonly logger = new Logger(LocationSyncService.name);

    constructor(
        @InjectRepository(LocationEntity)
        private readonly locations: Repository<LocationEntity>,
        @InjectRepository(WarehouseEntity)
        private readonly warehouses: Repository<WarehouseEntity>,
        @Inject(LocationSource)
        private readonly source: LocationSource,
        private readonly syncRuns: SyncRunService,
        private readonly lock: SyncLockService,
    ) {}

    /**
     * Sincroniza las ubicaciones (todas, o solo las de una bodega si se pasa su código DMS)
     * y deja constancia en `sync_runs`. Si falla, anota el error y lo vuelve a lanzar.
     */
    async sync(triggeredBy: SyncTrigger, warehouseDmsId?: string): Promise<LocationSyncResult> {
        // Si ya hay otra sincronización de este recurso, lanza SyncAlreadyRunningError sin anotar nada.
        return this.lock.runExclusive(RESOURCE, async () => {
            const run = await this.syncRuns.start(RESOURCE, triggeredBy);
            try {
                const result = await this.syncLocations(warehouseDmsId);
                await this.syncRuns.succeed(run, result);
                return result;
            } catch (error) {
                await this.syncRuns.fail(run, error);
                throw error;
            }
        });
    }

    /** Sincroniza solo las ubicaciones de una bodega, indicada por su id de Gestyx (UUID). */
    async syncWarehouse(triggeredBy: SyncTrigger, warehouseId: string): Promise<LocationSyncResult> {
        const warehouse = await this.warehouses.findOneBy({ id: warehouseId });
        if (!warehouse) {
            throw new NotFoundException(`Warehouse with id ${warehouseId} not found`);
        }
        return this.sync(triggeredBy, warehouse.dmsId);
    }

    private async syncLocations(warehouseDmsId?: string): Promise<LocationSyncResult> {
        const fromDms = await this.source.fetchLocations(warehouseDmsId);
        const now = new Date();
        let created = 0;
        let updated = 0;
        let skipped = 0;

        // Se cargan una sola vez para no hacer una consulta por cada ubicación.
        const warehouseByDmsId = new Map((await this.warehouses.find()).map((w) => [w.dmsId, w]));
        const existingByKey = new Map(
            (await this.locations.find()).map((l) => [`${l.warehouseId}|${l.dmsCode}`, l]),
        );

        for (const item of fromDms) {
            const warehouse = warehouseByDmsId.get(item.warehouseDmsId);
            if (!warehouse) {
                // La bodega aún no está en Gestyx (falta sincronizar bodegas): se omite y se avisa.
                skipped++;
                continue;
            }
            const existing = existingByKey.get(`${warehouse.id}|${item.dmsCode}`);
            if (existing) {
                existing.name = item.name;
                existing.syncedAt = now;
                await this.locations.save(existing);
                updated++;
            } else {
                await this.locations.save(
                    this.locations.create({
                        warehouseId: warehouse.id,
                        dmsCode: item.dmsCode,
                        name: item.name,
                        isActive: true,
                        syncedAt: now,
                    }),
                );
                created++;
            }
        }

        if (skipped > 0) {
            this.logger.warn(`${skipped} ubicaciones omitidas: su bodega no existe en Gestyx. Sincroniza las bodegas primero.`);
        }
        return { total: fromDms.length - skipped, created, updated };
    }
}
