/** Por qué no se puede enviar el traslado. El mensaje para la persona lo arma quien llama (la API). */
export type TransferRejection =
    /** El vehículo está en una tanda de ingreso abierta: todavía no es parte del inventario. */
    | 'reception_open'
    /** El vehículo no tiene ubicación en Gestyx: no hay origen del que sacarlo. */
    | 'vehicle_without_location'
    /** El destino es la misma ubicación donde ya está. */
    | 'same_location'
    /** La ubicación destino no es de la bodega del vehículo (entre bodegas es otro tipo de traslado). */
    | 'location_not_in_warehouse'
    /** El box elegido no es de la ubicación destino. */
    | 'box_not_in_location';

export interface TransferFacts {
    vehicle: { warehouseId: string | null; locationId: string | null; hasOpenReception: boolean };
    toLocation: { id: string; warehouseId: string };
    /** El box de destino; null si no se eligió ninguno (es opcional). */
    toBox: { locationId: string } | null;
}

/** Devuelve el primer motivo de rechazo, o null si se puede enviar. Va de lo más general a lo más específico. */
export function checkTransfer(facts: TransferFacts): TransferRejection | null {
    if (facts.vehicle.hasOpenReception) {
        return 'reception_open';
    }
    if (!facts.vehicle.locationId) {
        return 'vehicle_without_location';
    }
    if (facts.vehicle.locationId === facts.toLocation.id) {
        return 'same_location';
    }
    if (facts.vehicle.warehouseId !== facts.toLocation.warehouseId) {
        return 'location_not_in_warehouse';
    }
    if (facts.toBox && facts.toBox.locationId !== facts.toLocation.id) {
        return 'box_not_in_location';
    }
    return null;
}

/** Un texto opcional listo para guardar: sin espacios de más, y vacío = nada. */
export function cleanText(text: string | null | undefined): string | null {
    return text?.trim() || null;
}
