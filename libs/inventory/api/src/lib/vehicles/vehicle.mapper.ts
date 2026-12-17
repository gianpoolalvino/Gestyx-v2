import type { Vehicle } from '@gestyx/contracts-inventory';
import { VehicleEntity } from './vehicle.entity';

export function toVehicle(entity: VehicleEntity): Vehicle {
    return {
        id: entity.id,
        vin: entity.vin,
        engineNumber: entity.engineNumber,
        plate: entity.plate,
        brandCode: entity.brandCode,
        brand: entity.brand,
        modelCode: entity.modelCode,
        model: entity.model,
        modelYear: entity.modelYear,
        mileage: entity.mileage,
        colorCode: entity.colorCode,
        color: entity.color,
        warehouseId: entity.warehouseId,
        locationId: entity.locationId,
        boxId: entity.boxId,
        syncedAt: entity.syncedAt ? entity.syncedAt.toISOString() : null,
    };
}
