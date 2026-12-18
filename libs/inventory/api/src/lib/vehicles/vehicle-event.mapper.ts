import type { VehicleEvent } from '@gestyx/contracts-inventory';
import { VehicleEventEntity } from './vehicle-event.entity';

export function toVehicleEvent(entity: VehicleEventEntity): VehicleEvent {
    return {
        id: entity.id,
        vehicleId: entity.vehicleId,
        type: entity.type,
        occurredAt: entity.occurredAt.toISOString(),
        actorEmail: entity.actorEmail,
        fromLocationId: entity.fromLocationId,
        toLocationId: entity.toLocationId,
        fromBoxId: entity.fromBoxId,
        toBoxId: entity.toBoxId,
        receptionId: entity.receptionId,
        transferId: entity.transferId,
        notes: entity.notes,
    };
}
