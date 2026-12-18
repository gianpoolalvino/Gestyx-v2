import { ArrivalStatus, canReceive } from './arrival-status';

/** Por qué no se puede recibir un vehículo. El mensaje para la persona lo arma quien llama (la API). */
export type ReceptionRejection =
    /** El arrival no se puede recibir: ya se recibió o se descartó (pending y needs_review sí se reciben). */
    | 'arrival_not_receivable'
    /** El DMS no trajo código de marca; `vehicles.brand_code` es obligatorio. */
    | 'missing_brand_code'
    /** El DMS no dijo en qué bodega está. */
    | 'arrival_without_warehouse'
    /** El DMS dijo una bodega que Gestyx aún no tiene: hay que sincronizar las bodegas. */
    | 'warehouse_not_in_gestyx'
    /** La ubicación elegida no es de la bodega del vehículo. */
    | 'location_not_in_warehouse'
    /** El box elegido no es de la ubicación elegida. */
    | 'box_not_in_location';

/** Los hechos que hacen falta para decidir. Son datos simples: aquí no se toca la base de datos. */
export interface ReceptionFacts {
    arrival: {
        status: ArrivalStatus;
        brandCode: string | null;
        /** Código de la bodega según el DMS. */
        warehouseDmsId: string | null;
    };
    /** La bodega de Gestyx que corresponde al código del DMS; null si Gestyx aún no la tiene. */
    warehouseId: string | null;
    /** La ubicación elegida para dejar el vehículo. */
    location: { id: string; warehouseId: string };
    /** El box elegido; null si no se eligió ninguno (es opcional). */
    box: { locationId: string } | null;
}

/**
 * Comprueba si se puede recibir el vehículo. Devuelve el primer motivo de rechazo, o null si se puede.
 * El orden importa: va de lo más general (el estado del arrival) a lo más específico (el box).
 */
export function checkReception(facts: ReceptionFacts): ReceptionRejection | null {
    if (!canReceive(facts.arrival.status)) {
        return 'arrival_not_receivable';
    }
    if (!facts.arrival.brandCode?.trim()) {
        return 'missing_brand_code';
    }
    if (!facts.arrival.warehouseDmsId?.trim()) {
        return 'arrival_without_warehouse';
    }
    if (facts.warehouseId === null) {
        return 'warehouse_not_in_gestyx';
    }
    if (facts.location.warehouseId !== facts.warehouseId) {
        return 'location_not_in_warehouse';
    }
    if (facts.box !== null && facts.box.locationId !== facts.location.id) {
        return 'box_not_in_location';
    }
    return null;
}
