// Resumen de una ejecución de sincronización con el DMS (para mostrar «Última sincronización» en pantalla).
export interface SyncRunSummary {
    /** Qué se sincronizó: warehouses, locations o vehicles. */
    resource: string;
    /** manual = botón; scheduled = automática (cron). */
    triggeredBy: 'manual' | 'scheduled';
    status: 'success' | 'failed';
    startedAt: string;
    finishedAt: string | null;
    total: number | null;
    created: number | null;
    updated: number | null;
    /** Causa si falló (connection, login, timeout o unknown). El mensaje original no se expone. */
    errorKind: string | null;
}
