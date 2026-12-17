// Ubicacion: un lugar dentro de una bodega (ej. PARQUEADERO, TENJO).
export interface Location {
    id: string;
    warehouseId: string;
    dmsCode: string;
    name: string;
    isActive: boolean;
    syncedAt: string | null;
}

export interface LocationSyncResult {
    total: number;
    created: number;
    updated: number;
}
