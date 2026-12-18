import { HttpException } from '@nestjs/common';
import { ReceptionError, ReceptionErrorCode } from '../application/reception-error';

/** Qué respuesta HTTP y qué mensaje (para la persona) corresponde a cada motivo. Exhaustivo: si se añade un código, falla al compilar. */
const RESPONSES: Record<ReceptionErrorCode, { status: number; message: string }> = {
    arrival_not_found: { status: 404, message: 'El vehículo no está en el buzón de entrada' },
    location_not_found: { status: 404, message: 'La ubicación no existe' },
    box_not_found: { status: 404, message: 'El box no existe' },
    guide_vins_mismatch: { status: 422, message: 'Los VIN de la guía no coinciden con los de la tanda: corrígelos o agrega los vehículos que faltan' },
    invalid_checklist: { status: 400, message: 'El checklist no es válido: revisa los ítems y las copias de llaves' },
    nothing_to_update: { status: 400, message: 'Indica qué corregir: kilometraje, observaciones o checklist' },
    no_receptions_selected: { status: 400, message: 'Indica al menos una recepción para cerrar' },
    reception_not_found: { status: 404, message: 'Alguna de las recepciones indicadas no existe' },
    reception_already_completed: { status: 409, message: 'Alguna de las recepciones ya estaba cerrada' },
    arrival_not_receivable: { status: 409, message: 'Este vehículo ya no se puede recibir (ya se recibió o se descartó)' },
    vehicle_already_exists: { status: 409, message: 'Ya existe un vehículo con ese VIN' },
    duplicate_reception: { status: 409, message: 'Este vehículo ya fue recibido' },
    missing_brand_code: { status: 422, message: 'El DMS no trajo el código de marca: no se puede recibir' },
    arrival_without_warehouse: { status: 422, message: 'El DMS no indicó la bodega del vehículo: no se puede recibir' },
    warehouse_not_in_gestyx: { status: 422, message: 'Gestyx aún no tiene la bodega del vehículo: sincroniza las bodegas primero' },
    location_not_in_warehouse: { status: 400, message: 'La ubicación elegida no pertenece a la bodega del vehículo' },
    box_not_in_location: { status: 400, message: 'El box elegido no pertenece a la ubicación elegida' },
};

/** Convierte un error de recepción en una respuesta HTTP; cualquier otro error se deja pasar (500). */
export function toReceptionHttpError(error: unknown): unknown {
    if (error instanceof ReceptionError) {
        const { status, message } = RESPONSES[error.code];
        return new HttpException({ statusCode: status, message, code: error.code }, status);
    }
    return error;
}
