import type { ReceptionChecklist } from './reception-checklist';
import type { VehicleEventType } from './vehicle-event';
import type { ReceptionPhoto } from './vehicle-photos';

// Resultado de copiar los vehículos del DMS al buzón de entrada.
export interface ArrivalSyncResult {
    /** Vehículos distintos (por VIN) que mostró el DMS. */
    total: number;
    /** Vehículos nuevos en el buzón. */
    created: number;
    /** Vehículos del buzón cuyos datos cambiaron en el DMS (solo los que siguen pendientes o en revisión). */
    updated: number;
}

/** En qué etapa está un vehículo dentro del buzón de entrada. */
export type ArrivalStatus = 'pending' | 'needs_review' | 'registered' | 'discarded';

/** Por qué un vehículo quedó en revisión. */
export type ArrivalReviewReason = 'invalid_vin_length';

// Vehículo del buzón de entrada: lo que el DMS mostró y aún no se ha recibido (o ya se recibió). Se identifica por su VIN.
export interface Arrival {
    id: string;
    /** VIN normalizado (mayúsculas, sin espacios). */
    vin: string;
    engineNumber: string | null;
    plate: string | null;
    brandCode: string | null;
    brand: string | null;
    modelCode: string | null;
    model: string | null;
    modelYear: number | null;
    mileage: number | null;
    colorCode: string | null;
    color: string | null;
    /** Códigos tal como los da el DMS (no son ids de Gestyx). */
    warehouseDmsId: string | null;
    locationDmsCode: string | null;
    status: ArrivalStatus;
    /** Solo si status = needs_review. */
    reviewReason: ArrivalReviewReason | null;
    /** Cuándo apareció por primera vez en el buzón. */
    detectedAt: string;
    /** Última vez que el DMS lo mostró. La vista solo trae el mes en curso: no verlo no significa que salió. */
    lastSeenAt: string;
}

// Recepción de un vehículo del buzón: alguien confirma que llegó y dice dónde lo dejó. Al registrarla se crea el vehículo.
export interface VehicleReception {
    id: string;
    /** Arrival del que salió. */
    arrivalId: string;
    /** Vehículo creado al recibir. */
    vehicleId: string;
    locationId: string;
    boxId: string | null;
    /** `in_progress` = el registro de la tanda sigue abierto (el vehículo está oculto); `completed` = ya se cerró. */
    status: ReceptionStatus;
    /** Cuándo se cerró la tanda; null mientras esté `in_progress`. */
    completedAt: string | null;
    /** Guía de remisión con la que llegó; null si aún no se adjuntó (la guía es opcional). */
    deliveryNoteId: string | null;
    mileage: number | null;
    /** Quién lo recibió (correo del login con Google); null mientras no exista el login. */
    receivedByEmail: string | null;
    receivedAt: string;
    notes: string | null;
    /** Checklist de ingreso; null si no se llenó (es opcional). */
    checklist: ReceptionChecklist | null;
}

export type ReceptionStatus = 'in_progress' | 'completed';

/** Una recepción con los datos del vehículo, para la lista «en registro». */
export interface ReceptionListItem extends VehicleReception {
    vin: string;
    plate: string | null;
    brand: string | null;
    model: string | null;
    color: string | null;
    /** Dónde quedó: bodega, ubicación y box (los nombres, para mostrarlos sin otra consulta). */
    warehouseId: string;
    warehouseName: string | null;
    locationName: string | null;
    boxName: string | null;
}

/** Cifras de las tarjetas de la pantalla de ingresos. */
export interface ReceptionSummary {
    /** Recepciones registradas desde `since` (cualquier estado). */
    receivedSince: number;
    /** Recepciones con el registro de la tanda aún abierto. */
    inProgress: number;
    /** Llegadas del DMS que todavía se pueden recibir. */
    pendingArrivals: number;
    /** De esas, las que traen un VIN con observación. */
    needsReview: number;
}

/** Resultado de cerrar una tanda de recepciones. */
export interface CompleteReceptionsResult {
    /** La guía a la que quedaron vinculadas; null si se cerró sin guía. */
    deliveryNoteId: string | null;
    receptionIds: string[];
}

/** Otro vehículo que llegó con la misma guía. */
export interface DeliveryNoteVehicle {
    receptionId: string;
    vin: string;
    brand: string | null;
    model: string | null;
}

/** La guía de remisión de una recepción y los vehículos que vinieron con ella (una guía : n vehículos). */
export interface ReceptionDeliveryNote {
    id: string;
    number: string;
    fileName: string | null;
    fileMime: string | null;
    /** Si el archivo (foto o PDF) está guardado. Hasta que exista el servicio de archivos, siempre es false. */
    hasFile: boolean;
    uploadedByEmail: string | null;
    createdAt: string;
    /** Todos los vehículos de la guía, incluido el que se está viendo. */
    vehicles: DeliveryNoteVehicle[];
}

/** Un hecho del diario del vehículo, con los nombres ya resueltos. */
export interface ReceptionEventItem {
    id: string;
    type: VehicleEventType;
    occurredAt: string;
    actorEmail: string | null;
    /** Solo en traslados: la ubicación de la que salió. */
    fromLocationName: string | null;
    fromBoxName: string | null;
    toLocationName: string | null;
    toBoxName: string | null;
    notes: string | null;
}

/** Todo lo de una recepción para verla en su propia pantalla: el vehículo, dónde quedó, el checklist, la guía y su diario. */
export interface ReceptionDetail extends ReceptionListItem {
    engineNumber: string | null;
    modelYear: number | null;
    deliveryNote: ReceptionDeliveryNote | null;
    /** Fotos guardadas, en el orden en que se subieron. */
    photos: ReceptionPhoto[];
    /** Del más antiguo al más reciente. */
    events: ReceptionEventItem[];
}
