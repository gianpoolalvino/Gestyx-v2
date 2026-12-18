import { createHash } from 'node:crypto';
import { ArrivalData } from './arrival-data';

/**
 * Huella de los datos de un vehículo. Si dos huellas son distintas, el DMS cambió algo.
 * El orden de los campos es fijo: no cambiarlo, o todas las huellas guardadas dejarían de coincidir.
 */
export function fingerprint(data: ArrivalData): string {
    const ordered = [
        data.vin,
        data.engineNumber,
        data.plate,
        data.brandCode,
        data.brand,
        data.modelCode,
        data.model,
        data.modelYear,
        data.mileage,
        data.colorCode,
        data.color,
        data.warehouseDmsId,
        data.locationDmsCode,
    ];
    return createHash('sha256').update(JSON.stringify(ordered)).digest('hex');
}
