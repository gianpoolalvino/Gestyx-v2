import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { classifyDmsError } from './classify-dms-error';
import { SyncRunEntity, SyncTrigger } from './sync-run.entity';

@Injectable()
export class SyncRunService {
    private readonly logger = new Logger(SyncRunService.name);

    constructor(
        @InjectRepository(SyncRunEntity)
        private readonly repository: Repository<SyncRunEntity>,
    ) {}

    async start(resource: string, triggeredBy: SyncTrigger): Promise<SyncRunEntity> {
        const run = await this.repository.save(
            this.repository.create({ resource, triggeredBy, status: 'running', startedAt: new Date() }),
        );
        this.logger.log(`Sincronización de ${resource} iniciada (${triggeredBy})`);
        return run;
    }

    async succeed(
        run: SyncRunEntity,
        counts: { total: number; created: number; updated: number },
    ): Promise<void> {
        run.status = 'success';
        run.finishedAt = new Date();
        Object.assign(run, counts);
        await this.repository.save(run);
        this.logger.log(
            `Sincronización de ${run.resource} terminada: ${counts.total} leídas, ${counts.created} creadas, ${counts.updated} actualizadas`,
        );
    }

    async fail(run: SyncRunEntity, error: unknown): Promise<void> {
        const kind = classifyDmsError(error);
        const message = error instanceof Error ? error.message : String(error);
        run.status = 'failed';
        run.finishedAt = new Date();
        run.errorKind = kind;
        run.errorMessage = message.slice(0, 1000);
        await this.repository.save(run);
        this.logger.error(`Sincronización de ${run.resource} falló [${kind}]: ${message}`);
    }
}
