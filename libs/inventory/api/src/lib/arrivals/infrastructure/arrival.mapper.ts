import type { Arrival, VehicleReception } from '@gestyx/contracts-inventory';
import { DmsVehicleArrivalEntity } from './dms-vehicle-arrival.entity';
import { VehicleReceptionEntity } from './vehicle-reception.entity';

export function toArrival(entity: DmsVehicleArrivalEntity): Arrival {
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
        warehouseDmsId: entity.warehouseDmsId,
        locationDmsCode: entity.locationDmsCode,
        status: entity.status,
        reviewReason: entity.reviewReason,
        detectedAt: entity.createdAt.toISOString(),
        lastSeenAt: entity.lastSeenAt.toISOString(),
    };
}

export function toVehicleReception(entity: VehicleReceptionEntity): VehicleReception {
    return {
        id: entity.id,
        arrivalId: entity.arrivalId,
        vehicleId: entity.vehicleId,
        locationId: entity.locationId,
        boxId: entity.boxId,
        status: entity.status,
        completedAt: entity.completedAt?.toISOString() ?? null,
        deliveryNoteId: entity.deliveryNoteId,
        mileage: entity.mileage,
        receivedByEmail: entity.receivedByEmail,
        receivedAt: entity.receivedAt.toISOString(),
        notes: entity.notes,
        checklist: entity.checklist,
    };
}
