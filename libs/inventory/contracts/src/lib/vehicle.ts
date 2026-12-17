// Vehículo del inventario, copiado del DMS (vista v_an_pdiinventarios). Se identifica por su VIN.
export interface Vehicle {
    id: string;
    vin: string;
    engineNumber: string | null;
    plate: string | null;
    brandCode: string;
    brand: string | null;
    modelCode: string | null;
    model: string | null;
    modelYear: number | null;
    mileage: number | null;
    colorCode: string | null;
    color: string | null;
    /** Bodega y ubicación en Gestyx; null si el DMS trae una que Gestyx aún no tiene. */
    warehouseId: string | null;
    locationId: string | null;
    /** Box dentro de la ubicación (se asigna en Gestyx; null si aún no tiene). */
    boxId: string | null;
    syncedAt: string | null;
}

export interface VehicleSyncResult {
    total: number;
    created: number;
    updated: number;
}
