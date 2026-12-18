/** Un vehículo tal como lo entrega el DMS, ya traducido a nuestros nombres. */
export interface DmsVehicle {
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
    warehouseDmsId: string;
    locationDmsCode: string | null;
}

/** Puerto: de dónde salen los vehículos que llegan al buzón de entrada. Hoy es el DMS (o un falso para desarrollo). */
export interface VehicleSource {
    fetchVehicles(): Promise<DmsVehicle[]>;
}

export const VehicleSource = Symbol('VEHICLE_SOURCE');
