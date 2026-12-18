import { TransferRejection } from '../domain/transfer-rules';

export type TransferErrorCode =
    | TransferRejection
    | 'vehicle_not_found'
    | 'location_not_found'
    | 'box_not_found'
    | 'transfer_not_found'
    /** El traslado ya no está pendiente: ya se recibió, o el vehículo se volvió a trasladar. */
    | 'transfer_not_pending'
    /** La base de datos rechazó el traslado por duplicado (la última defensa: un UNIQUE). */
    | 'duplicate_transfer';

/** El mensaje para la persona y el código HTTP los decide quien llama (la API). */
export class TransferError extends Error {
    constructor(readonly code: TransferErrorCode) {
        super(code);
        this.name = 'TransferError';
    }
}
