import { Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SyncLockService, SyncRunService, SyncTrigger } from '@gestyx/api-dms';
import type { WarehouseSyncResult } from '@gestyx/contracts-inventory';
import { WarehouseEntity } from '../../warehouses/warehouse.entity';
import { WarehouseSource } from './warehouse-source';

/** Nombre con el que esta sincronización queda anotada en `sync_runs`. */
const RESOURCE = 'warehouses';

@Injectable()
export class WarehouseSyncService {
    constructor(
        @InjectRepository(WarehouseEntity)
        private readonly repository: Repository<WarehouseEntity>,
        @Inject(WarehouseSource)
        private readonly source: WarehouseSource,
        private readonly syncRuns: SyncRunService,
        private readonly lock: SyncLockService,
    ) {}

    /** Sincroniza y deja constancia en `sync_runs`. Si falla, anota el error y lo vuelve a lanzar. */
    async sync(triggeredBy: SyncTrigger): Promise<WarehouseSyncResult> {
        // Si ya hay otra sincronización de este recurso, lanza SyncAlreadyRunningError sin anotar nada.
        return this.lock.runExclusive(RESOURCE, async () => {
            const run = await this.syncRuns.start(RESOURCE, triggeredBy);
            try {
                const result = await this.syncWarehouses();
                await this.syncRuns.succeed(run, result);
                return result;
            } catch (error) {
                await this.syncRuns.fail(run, error);
                throw error;
            }
        });
    }

    private async syncWarehouses(): Promise<WarehouseSyncResult> {
        const fromDms = await this.source.fetchWarehouses();
        const now = new Date();
        let created = 0;
        let updated = 0;

        for (const item of fromDms) {
            const existing = await this.repository.findOneBy({ dmsId: item.dmsId });
            if (existing) {
                existing.name = item.name;
                existing.syncedAt = now;
                await this.repository.save(existing);
                updated++;
            } else {
                await this.repository.save(
                    this.repository.create({
                        dmsId: item.dmsId,
                        name: item.name,
                        isActive: true,
                        syncedAt: now,
                    }),
                );
                created++;
            }
        }

        return { total: fromDms.length, created, updated };
    }
}
