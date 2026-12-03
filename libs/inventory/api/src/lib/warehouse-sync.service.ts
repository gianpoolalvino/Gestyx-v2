import { Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { WarehouseSyncResult } from '@gestyx/contracts-inventory';
import { WarehouseEntity } from './warehouse.entity';
import { WarehouseSource } from './warehouse-source';

@Injectable()
export class WarehouseSyncService {
    constructor(
        @InjectRepository(WarehouseEntity)
        private readonly repository: Repository<WarehouseEntity>,
        @Inject(WarehouseSource)
        private readonly source: WarehouseSource,
    ) {}

    async sync(): Promise<WarehouseSyncResult> {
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