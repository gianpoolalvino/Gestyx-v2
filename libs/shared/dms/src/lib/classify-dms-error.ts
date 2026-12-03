import type { SyncErrorKind } from './sync-run.entity';

/** Código de error de `mssql` → causa que se entiende. Para soportar otro código, añadir una línea. */
const ERROR_KIND_BY_CODE = new Map<string, SyncErrorKind>([
    ['ELOGIN', 'login'],
    ['ESOCKET', 'connection'],
    ['EINSTLOOKUP', 'connection'],
    ['ECONNCLOSED', 'connection'],
    ['ENOTOPEN', 'connection'],
    ['ETIMEOUT', 'timeout'],
]);

/** Traduce el código de error de `mssql` a una causa que se entiende. */
export function classifyDmsError(error: unknown): SyncErrorKind {
    const code = (error as { code?: string } | null)?.code;
    return (code && ERROR_KIND_BY_CODE.get(code)) || 'unknown';
}
