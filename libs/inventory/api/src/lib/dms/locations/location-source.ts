/** Una ubicacion tal como la entrega el DMS, ya traducida a nuestros nombres. */
export interface DmsLocation {
    warehouseDmsId: string;
    dmsCode: string;
    name: string;
}

/** Puerto: de donde salen las ubicaciones. Hoy es el DMS (o un falso para desarrollo). */
export interface LocationSource {
    /** Sin argumento trae las de todas las bodegas de vehiculos; con argumento, solo las de esa bodega. */
    fetchLocations(warehouseDmsId?: string): Promise<DmsLocation[]>;
}

export const LocationSource = Symbol('LOCATION_SOURCE');
