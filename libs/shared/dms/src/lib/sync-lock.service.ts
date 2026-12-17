import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

/** Ya hay una sincronización de ese recurso en curso (por ejemplo, la automática mientras alguien pulsa el botón). */
export class SyncAlreadyRunningError extends Error {
    constructor(readonly resource: string) {
        super(`Ya hay una sincronización de ${resource} en curso`);
    }
}

/**
 * Evita que dos sincronizaciones del mismo recurso corran a la vez, usando un «advisory lock» de Postgres.
 * Es el equivalente a GET_LOCK de MySQL: si el proceso muere, Postgres libera el candado solo.
 */
@Injectable()
export class SyncLockService {
    constructor(private readonly dataSource: DataSource) {}

    /** Ejecuta `work` si nadie más está sincronizando `resource`; si no, lanza `SyncAlreadyRunningError`. */
    async runExclusive<T>(resource: string, work: () => Promise<T>): Promise<T> {
        const key = `gestyx:sync:${resource}`;
        // El candado pertenece a esta conexión: se mantiene abierta (y aparte) mientras dura el trabajo.
        const runner = this.dataSource.createQueryRunner();
        await runner.connect();
        try {
            const rows: { locked: boolean }[] = await runner.query(
                'SELECT pg_try_advisory_lock(hashtext($1)) AS locked',
                [key],
            );
            if (!rows[0]?.locked) {
                throw new SyncAlreadyRunningError(resource);
            }
            try {
                return await work();
            } finally {
                await runner.query('SELECT pg_advisory_unlock(hashtext($1))', [key]);
            }
        } finally {
            await runner.release();
        }
    }
}
