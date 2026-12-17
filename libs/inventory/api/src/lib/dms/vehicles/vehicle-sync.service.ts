import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SyncLockService, SyncRunService, SyncTrigger } from '@gestyx/api-dms';
import type { VehicleSyncResult } from '@gestyx/contracts-inventory';
import { LocationEntity } from '../../locations/location.entity';
import { VehicleEntity } from '../../vehicles/vehicle.entity';
import { VehicleSource } from './vehicle-source';
import { WarehouseEntity } from '../../warehouses/warehouse.entity';

/** Nombre con el que esta sincronización queda anotada en `sync_runs`. */
const RESOURCE = 'vehicles';
/** Cuántos vehículos se guardan por lote (evita miles de consultas sueltas). */
const CHUNK = 200;

@Injectable()
export class VehicleSyncService {
    private readonly logger = new Logger(VehicleSyncService.name);

    constructor(
        @InjectRepository(VehicleEntity)
        private readonly vehicles: Repository<VehicleEntity>,
        @InjectRepository(WarehouseEntity)
        private readonly warehouses: Repository<WarehouseEntity>,
        @InjectRepository(LocationEntity)
        private readonly locations: Repository<LocationEntity>,
        @Inject(VehicleSource)
        private readonly source: VehicleSource,
        private readonly syncRuns: SyncRunService,
        private readonly lock: SyncLockService,
    ) {}

    /** Sincroniza el inventario y deja constancia en `sync_runs`. Si falla, anota el error y lo vuelve a lanzar. */
    async sync(triggeredBy: SyncTrigger): Promise<VehicleSyncResult> {
        // Si ya hay otra sincronización de este recurso, lanza SyncAlreadyRunningError sin anotar nada.
        return this.lock.runExclusive(RESOURCE, async () => {
            const run = await this.syncRuns.start(RESOURCE, triggeredBy);
            try {
                const result = await this.syncVehicles();
                await this.syncRuns.succeed(run, result);
                return result;
            } catch (error) {
                await this.syncRuns.fail(run, error);
                throw error;
            }
        });
    }

    private async syncVehicles(): Promise<VehicleSyncResult> {
        // Si un VIN viene repetido en el DMS, gana la última fila.
        const fromDms = [...new Map((await this.source.fetchVehicles()).map((v) => [v.vin, v])).values()];
        const now = new Date();

        const warehouseByDmsId = new Map((await this.warehouses.find()).map((w) => [w.dmsId, w]));
        const locationByKey = new Map(
            (await this.locations.find()).map((l) => [`${l.warehouseId}|${l.dmsCode}`, l]),
        );
        const existingByVin = new Map((await this.vehicles.find()).map((v) => [v.vin, v]));

        let created = 0;
        let updated = 0;
        let unlinked = 0;
        const toSave: VehicleEntity[] = [];

        for (const item of fromDms) {
            const warehouse = warehouseByDmsId.get(item.warehouseDmsId) ?? null;
            const location =
                warehouse && item.locationDmsCode
                    ? locationByKey.get(`${warehouse.id}|${item.locationDmsCode}`) ?? null
                    : null;
            if (!warehouse || (item.locationDmsCode && !location)) {
                unlinked++;
            }

            const entity = existingByVin.get(item.vin) ?? this.vehicles.create({ vin: item.vin });
            if (entity.id) {
                updated++;
            } else {
                created++;
            }
            // La bodega y la ubicación siguen lo que diga el DMS; si cambia de ubicación, el box anterior ya no aplica.
            const newLocationId = location?.id ?? null;
            if (entity.id && entity.locationId !== newLocationId) {
                entity.boxId = null;
            }
            entity.warehouseId = warehouse?.id ?? null;
            entity.locationId = newLocationId;
            Object.assign(entity, {
                engineNumber: item.engineNumber,
                plate: item.plate,
                brandCode: item.brandCode,
                brand: item.brand,
                modelCode: item.modelCode,
                model: item.model,
                modelYear: item.modelYear,
                mileage: item.mileage,
                colorCode: item.colorCode,
                color: item.color,
                syncedAt: now,
            });
            toSave.push(entity);
        }

        await this.vehicles.save(toSave, { chunk: CHUNK });

        // La vista del DMS muestra solo el mes en curso: que un vehículo deje de aparecer NO significa que haya
        // salido. Por eso solo se crean y actualizan vehículos; nunca se borran ni se marcan como salidos.
        if (fromDms.length === 0) {
            this.logger.warn('El DMS no devolvió vehículos (¿la vista está vacía o cambió?). No se modificó nada.');
        }
        if (unlinked > 0) {
            this.logger.warn(`${unlinked} vehículos con bodega o ubicación que Gestyx aún no tiene. Sincroniza bodegas y ubicaciones primero.`);
        }

        return { total: fromDms.length, created, updated };
    }
}
