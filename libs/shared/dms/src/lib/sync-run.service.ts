import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { classifyDmsError } from './classify-dms-error';
import { SyncRunEntity, SyncTrigger } from './sync-run.entity';

/** Cuántas sincronizaciones seguidas deben fallar para lanzar la alerta (variable SYNC_ALERT_THRESHOLD). */
const DEFAULT_ALERT_THRESHOLD = 3;

@Injectable()
export class SyncRunService {
    private readonly logger = new Logger(SyncRunService.name);

    constructor(
        @InjectRepository(SyncRunEntity)
        private readonly repository: Repository<SyncRunEntity>,
        private readonly config: ConfigService,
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
        await this.alertIfFailingRepeatedly(run.resource, kind);
    }

    /**
     * Si las últimas ejecuciones de un recurso fallaron todas seguidas, escribe una línea `ALERTA` en el log.
     * Ese texto es el que luego se convierte en aviso (Cloud Logging, correo, Slack). Un éxito reinicia la cuenta.
     */
    private async alertIfFailingRepeatedly(resource: string, kind: string): Promise<void> {
        const threshold = this.alertThreshold();
        const consecutive = await this.consecutiveFailures(resource, threshold);
        if (consecutive >= threshold) {
            this.logger.error(
                `ALERTA: la sincronización de ${resource} lleva ${consecutive} ejecuciones seguidas fallando (última causa: ${kind})`,
            );
        }
    }

    private async consecutiveFailures(resource: string, limit: number): Promise<number> {
        const lastRuns = await this.repository.find({
            where: { resource, status: Not('running') },
            order: { startedAt: 'DESC' },
            take: limit,
        });
        let count = 0;
        for (const run of lastRuns) {
            if (run.status !== 'failed') {
                break;
            }
            count++;
        }
        return count;
    }

    private alertThreshold(): number {
        const value = Number(this.config.get('SYNC_ALERT_THRESHOLD'));
        return Number.isInteger(value) && value > 0 ? value : DEFAULT_ALERT_THRESHOLD;
    }
}
