import { Injectable } from '@nestjs/common';
import { DmsClient } from '@gestyx/api-dms';
import { DmsVehicle, VehicleSource } from './vehicle-source';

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
                vin,
                engineNumber: clean(row.NUMERO_MOTOR),
                plate: clean(row.PLACA),
                brandCode: String(row.CODIGO_MARCA),
                brand: clean(row.MARCA),
                modelCode: clean(row.CODIGO_MODELO),
                model: clean(row.MODELO),
                modelYear: row.YEARMOD ?? null,
                mileage: row.KILOMETRAJE ?? null,
                colorCode: clean(row.CODIGO_COLOR),
                color: clean(row.COLOR),
                warehouseDmsId: String(row.CODIGO_BODEGA),
                locationDmsCode: clean(row.CODIGO_UBICACION),
            });
        }
        return vehicles;
    }
}
