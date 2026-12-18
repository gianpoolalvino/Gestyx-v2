import type { VehicleTransfer } from '@gestyx/contracts-inventory';
import { VehicleTransferEntity } from './vehicle-transfer.entity';

/** Pasa la fila (con vehículo, ubicaciones y boxes cargados) al contrato de la API. */
export function toVehicleTransfer(entity: VehicleTransferEntity): VehicleTransfer {
    return {
        id: entity.id,
        vehicleId: entity.vehicleId,
        vin: entity.vehicle?.vin ?? '',
        brand: entity.vehicle?.brand ?? null,
        model: entity.vehicle?.model ?? null,
        color: entity.vehicle?.color ?? null,
        status: entity.status,
        fromLocationId: entity.fromLocationId,
        fromLocationName: entity.fromLocation?.name ?? '',
        fromBoxName: entity.fromBox?.name ?? null,
        toLocationId: entity.toLocationId,
        toLocationName: entity.toLocation?.name ?? '',
        toBoxName: entity.toBox?.name ?? null,
        sentAt: entity.sentAt.toISOString(),
        sentByEmail: entity.sentByEmail,
        receivedAt: entity.receivedAt?.toISOString() ?? null,
        receivedByEmail: entity.receivedByEmail,
        carrier: entity.carrier,
        driver: entity.driver,
        truckPlate: entity.truckPlate,
        notes: entity.notes,
        receiveNotes: entity.receiveNotes,
    };
}
