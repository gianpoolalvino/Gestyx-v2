// Solicitud de vehículos: alguien pide uno o varios vehículos para una ubicación, con un motivo (el tipo).
// Cada vehículo de la solicitud avanza por sus pasos; el estado de la solicitud sale del de sus vehículos.

/** Enviada → Recibida → Procesando → Despachado → Recepcionado por el solicitante; o Rechazada. */
export type RequestStatus = 'sent' | 'received' | 'processing' | 'dispatched' | 'delivered' | 'rejected';

/** Qué tan atrasada va una solicitud abierta, según los plazos de su tipo. */
export type RequestAlert = 'none' | 'first' | 'final' | 'overdue';

export interface VehicleRequestItem {
    id: string;
    vehicleId: string;
    vin: string;
    brand: string | null;
    model: string | null;
    color: string | null;
    status: RequestStatus;
    /** Motivo del rechazo, si se rechazó. */
    rejectReason: string | null;
    /** Cuándo cambió por última vez de estado. */
    statusChangedAt: string;
}

export interface VehicleRequest {
    id: string;
    /** Número que ve la persona (correlativo). */
    number: number;
    typeId: string;
    typeCode: string;
    typeName: string;
    destinationLocationId: string;
    destinationLocationName: string;
    destinationWarehouseName: string | null;
    /** Fecha en que se necesitan los vehículos (AAAA-MM-DD). */
    requiredDate: string;
    comment: string | null;
    status: RequestStatus;
    requestedByEmail: string | null;
    createdAt: string;
    /** Fecha límite para atenderla: creación + plazo del tipo. */
    dueAt: string;
    alert: RequestAlert;
    items: VehicleRequestItem[];
}

export type VehicleRequestEventType = 'created' | 'status_changed';

export interface VehicleRequestEvent {
    id: string;
    type: VehicleRequestEventType;
    /** Vehículo al que se refiere (nulo en `created`). */
    vin: string | null;
    toStatus: RequestStatus;
    actorEmail: string | null;
    notes: string | null;
    occurredAt: string;
}

export interface VehicleRequestDetail extends VehicleRequest {
    events: VehicleRequestEvent[];
}
