import { HttpException } from '@nestjs/common';
import { TransferError, TransferErrorCode } from '../application/transfer-error';

/** Qué respuesta HTTP y qué mensaje (para la persona) corresponde a cada motivo. Exhaustivo: si se añade un código, falla al compilar. */
const RESPONSES: Record<TransferErrorCode, { status: number; message: string }> = {
    vehicle_not_found: { status: 404, message: 'El vehículo no existe' },
    location_not_found: { status: 404, message: 'La ubicación de destino no existe' },
    box_not_found: { status: 404, message: 'El box no existe' },
    transfer_not_found: { status: 404, message: 'El traslado no existe' },
    transfer_not_pending: { status: 409, message: 'Este traslado ya no está pendiente: ya se recibió, o el vehículo se volvió a trasladar' },
    duplicate_transfer: { status: 409, message: 'Este vehículo ya tiene un traslado en curso: inténtalo de nuevo' },
    reception_open: { status: 409, message: 'Este vehículo todavía está en un ingreso sin cerrar: termina el ingreso antes de trasladarlo' },
    vehicle_without_location: { status: 422, message: 'Este vehículo todavía no tiene una ubicación en Gestyx: no se puede trasladar' },
    same_location: { status: 400, message: 'El vehículo ya está en esa ubicación' },
    location_not_in_warehouse: { status: 400, message: 'La ubicación elegida no es de la bodega del vehículo (entre bodegas es otro tipo de traslado)' },
    box_not_in_location: { status: 400, message: 'El box elegido no pertenece a la ubicación de destino' },
};

/** Convierte un error de traslado en una respuesta HTTP; cualquier otro error se deja pasar (500). */
export function toTransferHttpError(error: unknown): unknown {
    if (error instanceof TransferError) {
        const { status, message } = RESPONSES[error.code];
        return new HttpException({ statusCode: status, message, code: error.code }, status);
    }
    return error;
}
