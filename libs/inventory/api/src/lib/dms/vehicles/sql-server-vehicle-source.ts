import { Injectable } from '@nestjs/common';
import { DmsClient } from '@gestyx/api-dms';
import { DmsVehicle, VehicleSource } from '../../arrivals/application/vehicle-source';

/** Fila tal como viene de la vista del DMS. Estos nombres no salen de esta clase. */
interface DmsVehicleRow {
    VIN: string | null;
    NUMERO_MOTOR: string | null;
    CODIGO_MARCA: number;
    MARCA: string | null;
    PLACA: string | null;
    CODIGO_MODELO: string | null;
    MODELO: string | null;
    YEARMOD: number | null;
    KILOMETRAJE: number | null;
    CODIGO_COLOR: string | null;
    COLOR: string | null;
    CODIGO_BODEGA: number;
    CODIGO_UBICACION: string | null;
}

const clean = (value: string | null | undefined): string | null => {
    const text = (value ?? '').trim();
    return text === '' ? null : text;
};

@Injectable()
export class SqlServerVehicleSource implements VehicleSource {
    constructor(private readonly dms: DmsClient) {}

    async fetchVehicles(): Promise<DmsVehicle[]> {
        const rows = await this.dms.query<DmsVehicleRow>(
            `SELECT VIN, NUMERO_MOTOR, CODIGO_MARCA, MARCA, PLACA, CODIGO_MODELO, MODELO, YEARMOD,
                    KILOMETRAJE, CODIGO_COLOR, COLOR, CODIGO_BODEGA, CODIGO_UBICACION
             FROM v_an_pdiinventarios`,
        );
        const vehicles: DmsVehicle[] = [];
        for (const row of rows) {
            const vin = clean(row.VIN)?.toUpperCase();
            if (!vin) {
                continue; // sin VIN no se puede identificar el vehículo
            }
            vehicles.push({
                // vin es igual a numero de motor ?
                vin, // SI HAY
                engineNumber: clean(row.NUMERO_MOTOR),  // si hay
                plate: clean(row.PLACA), // si hay
                brandCode: String(row.CODIGO_MARCA), // si hay
                brand: clean(row.MARCA), // si hay
                modelCode: clean(row.CODIGO_MODELO), // si hay
                model: clean(row.MODELO), // si hay
                modelYear: row.YEARMOD ?? null, // si hay
                mileage: row.KILOMETRAJE ?? null, // si hay
                colorCode: clean(row.CODIGO_COLOR), // si hay
                color: clean(row.COLOR), // si hay
                warehouseDmsId: String(row.CODIGO_BODEGA),
                locationDmsCode: clean(row.CODIGO_UBICACION),
            });
        }
        return vehicles;
    }
}
