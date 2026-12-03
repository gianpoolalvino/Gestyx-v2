import { Column, Entity, Index } from 'typeorm';
import { GestyxBaseEntity } from '@gestyx/api-shared';

export type SyncStatus = 'running' | 'success' | 'failed';
export type SyncTrigger = 'manual' | 'scheduled';
export type SyncErrorKind = 'connection' | 'login' | 'timeout' | 'unknown';

/** Cuaderno de la sincronización: una fila por cada ejecución, de cualquier tabla sincronizada con el DMS. */
@Entity('sync_runs')
@Index(['resource', 'startedAt'])
export class SyncRunEntity extends GestyxBaseEntity {
    @Column({ name: 'resource', type: 'varchar', comment: 'Qué se sincronizó (warehouses, ...)' })
    resource!: string;

    @Column({ name: 'triggered_by', type: 'varchar', comment: 'Quién la disparó: manual (botón) o scheduled (cron)' })
    triggeredBy!: SyncTrigger;

    @Column({ name: 'status', type: 'varchar', comment: 'running, success o failed' })
    status!: SyncStatus;

    @Column({ name: 'started_at', type: 'timestamptz', comment: 'Cuándo empezó' })
    startedAt!: Date;

    @Column({ name: 'finished_at', type: 'timestamptz', nullable: true, comment: 'Cuándo terminó; nulo si sigue en curso' })
    finishedAt!: Date | null;

    @Column({ name: 'total', type: 'int', nullable: true, comment: 'Filas leídas del DMS' })
    total!: number | null;

    @Column({ name: 'created', type: 'int', nullable: true, comment: 'Filas creadas en Gestyx' })
    created!: number | null;

    @Column({ name: 'updated', type: 'int', nullable: true, comment: 'Filas actualizadas en Gestyx' })
    updated!: number | null;

    @Column({ name: 'error_kind', type: 'varchar', nullable: true, comment: 'connection, login, timeout o unknown' })
    errorKind!: SyncErrorKind | null;

    @Column({ name: 'error_message', type: 'text', nullable: true, comment: 'Mensaje del error' })
    errorMessage!: string | null;
}
