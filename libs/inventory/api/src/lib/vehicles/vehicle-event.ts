import type { VehicleEventType } from '@gestyx/contracts-inventory';

/** Un evento nuevo para el diario de un vehículo. Quien lo escribe (recepción, cambio de box...) no pone el id. */
export interface NewVehicleEvent {
    vehicleId: string;
    type: VehicleEventType;
    occurredAt: Date;
    actorEmail: string | null;
    fromLocationId?: string | null;
    toLocationId?: string | null;
    fromBoxId?: string | null;
    toBoxId?: string | null;
    /** Solo en `received`. */
    receptionId?: string | null;
    /** Solo en `transfer_sent` y `transfer_received`. */
    transferId?: string | null;
    notes?: string | null;
}
