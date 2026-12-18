// Diario de un vehículo: cada cosa que le pasa es un evento. Solo se agregan, nunca se editan ni se borran.
export type VehicleEventType = 'received' | 'box_changed' | 'reception_edited' | 'transfer_sent' | 'transfer_received';

export interface VehicleEvent {
    id: string;
    vehicleId: string;
    type: VehicleEventType;
    occurredAt: string;
    /** Quién lo hizo (correo del login con Google); null mientras no exista el login. */
    actorEmail: string | null;
    fromLocationId: string | null;
    toLocationId: string | null;
    fromBoxId: string | null;
    toBoxId: string | null;
    /** Solo en `received`: la recepción que originó el evento. */
    receptionId: string | null;
    /** Solo en `transfer_sent` y `transfer_received`: el traslado. */
    transferId: string | null;
    notes: string | null;
}
