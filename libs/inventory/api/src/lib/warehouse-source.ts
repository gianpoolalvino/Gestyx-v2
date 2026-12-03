export interface DmsWarehouse {
    dmsId: string;
    name: string;
}

export interface WarehouseSource {
    fetchWarehouses(): Promise<DmsWarehouse[]>;
}

export const WarehouseSource = Symbol('WAREHOUSE_SOURCE');
