import type { VehicleRequest, VehicleRequestDetail, VehicleRequestEvent } from '@gestyx/contracts-inventory';
import { alertOf, dueAtOf } from './request-rules';
import { VehicleRequestEventEntity } from './vehicle-request-event.entity';
import { VehicleRequestEntity } from './vehicle-request.entity';

/** Pasa la solicitud (con tipo, ubicación, bodega, vehículos) al contrato. Los atrasos se calculan al leer, con los plazos de hoy. */
export function toVehicleRequest(entity: VehicleRequestEntity, now: Date = new Date()): VehicleRequest {
    const type = entity.type;
    return {
        id: entity.id,
        number: entity.number,
        typeId: entity.requestTypeId,
        typeCode: type?.code ?? '',
        typeName: type?.name ?? '',
        destinationLocationId: entity.destinationLocationId,
        destinationLocationName: entity.destinationLocation?.name ?? '',
        destinationWarehouseName: entity.destinationLocation?.warehouse?.name ?? null,
        requiredDate: entity.requiredDate,
        comment: entity.comment,
        status: entity.status,
        requestedByEmail: entity.requestedByEmail,
        createdAt: entity.createdAt.toISOString(),
        dueAt: type ? dueAtOf(entity.createdAt, type.dueDays).toISOString() : entity.createdAt.toISOString(),
        alert: type ? alertOf(entity.status, entity.createdAt, type, now) : 'none',
        items: [...(entity.items ?? [])]
            .sort((a, b) => (a.vehicle?.vin ?? '').localeCompare(b.vehicle?.vin ?? ''))
            .map((item) => ({
                id: item.id,
                vehicleId: item.vehicleId,
                vin: item.vehicle?.vin ?? '',
                brand: item.vehicle?.brand ?? null,
                model: item.vehicle?.model ?? null,
                color: item.vehicle?.color ?? null,
                status: item.status,
                rejectReason: item.rejectReason,
                statusChangedAt: item.statusChangedAt.toISOString(),
            })),
    };
}

export function toVehicleRequestDetail(entity: VehicleRequestEntity, events: VehicleRequestEventEntity[], now: Date = new Date()): VehicleRequestDetail {
    const vinOf = new Map((entity.items ?? []).map((item) => [item.id, item.vehicle?.vin ?? '']));
    const mapped: VehicleRequestEvent[] = events.map((event) => ({
        id: event.id,
        type: event.type,
        vin: event.itemId ? (vinOf.get(event.itemId) ?? null) : null,
        toStatus: event.toStatus,
        actorEmail: event.actorEmail,
        notes: event.notes,
        occurredAt: event.occurredAt.toISOString(),
    }));
    return { ...toVehicleRequest(entity, now), events: mapped };
}
