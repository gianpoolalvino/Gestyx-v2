import { Controller, Get } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ApiTags } from '@nestjs/swagger';
import { Not, Repository } from 'typeorm';
import { SyncRunEntity } from '@gestyx/api-dms';
import type { SyncRunSummary } from '@gestyx/contracts-inventory';

/** Las sincronizaciones de este dominio, en el orden en que se muestran. */
const RESOURCES = ['warehouses', 'locations', 'vehicle-arrivals'];

@ApiTags('sync-runs')
@Controller('sync-runs')
export class SyncRunsController {
    constructor(
        @InjectRepository(SyncRunEntity)
        private readonly repository: Repository<SyncRunEntity>,
    ) {}

    /** La última ejecución terminada (bien o mal) de cada recurso. Los recursos que nunca corrieron no aparecen. */
    @Get('latest')
    async latest(): Promise<SyncRunSummary[]> {
        const summaries: SyncRunSummary[] = [];
        for (const resource of RESOURCES) {
            const run = await this.repository.findOne({
                where: { resource, status: Not('running') },
                order: { startedAt: 'DESC' },
            });
            if (run) {
                summaries.push({
                    resource: run.resource,
                    triggeredBy: run.triggeredBy,
                    status: run.status as 'success' | 'failed',
                    startedAt: run.startedAt.toISOString(),
                    finishedAt: run.finishedAt ? run.finishedAt.toISOString() : null,
                    total: run.total,
                    created: run.created,
                    updated: run.updated,
                    errorKind: run.errorKind,
                });
            }
        }
        return summaries;
    }
}
