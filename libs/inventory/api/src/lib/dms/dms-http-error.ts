import { BadGatewayException, ConflictException } from '@nestjs/common';
import { classifyDmsError, SyncAlreadyRunningError } from '@gestyx/api-dms';

/**
 * Convierte un error de sincronización en la respuesta HTTP adecuada.
 * Si ya hay otra sincronización corriendo devuelve 409. Si es un problema con el DMS devuelve 502 solo con la causa (el mensaje original puede
 * incluir nombres de servidor o usuario); si no, devuelve el error tal cual (500).
 */
export function toSyncHttpError(error: unknown): unknown {
    if (error instanceof SyncAlreadyRunningError) {
        return new ConflictException({ message: 'Ya hay una sincronización en curso', kind: 'busy' });
    }
    const kind = classifyDmsError(error);
    if (kind === 'unknown') {
        return error;
    }
    return new BadGatewayException({ message: 'No se pudo sincronizar con el DMS', kind });
}
