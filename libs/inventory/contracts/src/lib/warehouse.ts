// interfaz de la bodega : 
export interface Warehouse {
    id: string;
    dmsId: string;
    name: string;
    isActive: boolean;
    syncedAt: string | null;
}

export interface WarehouseSyncResult{
    total: number;
    created: number;
    updated: number;
}