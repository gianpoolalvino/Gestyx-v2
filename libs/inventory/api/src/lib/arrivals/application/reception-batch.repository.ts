import type { ReceptionChecklist, ReceptionDetail, ReceptionListItem, ReceptionStatus, ReceptionSummary } from '@gestyx/contracts-inventory';
import { NewVehicleEvent } from '../../vehicles/vehicle-event';
import { ReceptionPatch } from '../domain/reception-edit';

export interface ReceptionFilter {
    /** Sin estado = todas. */
    status?: ReceptionStatus;
    /** Recibidas desde esta fecha (incluida). */
    from?: Date;
    /** Recibidas hasta esta fecha (excluida). */
    to?: Date;
    limit: number;
}

/** Una recepción bloqueada para corregirla: lo corregible y el kilometraje actual de su vehículo. */
export interface EditableReception {
    id: string;
    vehicleId: string;
    mileage: number | null;
    notes: string | null;
    checklist: ReceptionChecklist | null;
    /** El kilometraje que hoy tiene el vehículo (puede haber cambiado desde que se recibió). */
    vehicleMileage: number | null;
}

/** Todo lo que se hace DENTRO de la transacción de cerrar (o corregir) una tanda de recepciones. */
export interface ReceptionBatchUnitOfWork {
    /** Busca esas recepciones y **las bloquea** (`FOR UPDATE`) hasta que termine la transacción. */
    lockReceptions(ids: string[]): Promise<{ id: string; status: ReceptionStatus; vin: string }[]>;
    /** El id de la guía con ese número (ya normalizado): la crea si no existe, sin fallar si otra persona la crea a la vez. */
    findOrCreateDeliveryNote(number: string, uploadedByEmail: string | null): Promise<string>;
    /** Busca la recepción y **la bloquea** para corregirla; null si no existe. */
    lockReceptionForEdit(id: string): Promise<EditableReception | null>;
    /** Guarda solo lo que viene en `changes`. */
    updateReception(id: string, changes: ReceptionPatch): Promise<void>;
    updateVehicleMileage(vehicleId: string, mileage: number | null): Promise<void>;
    /** Escribe un evento en el diario del vehículo, dentro de la misma transacción. */
    recordVehicleEvent(event: NewVehicleEvent): Promise<void>;
    /** Marca como cerradas esas recepciones. Con guía (`deliveryNoteId`) las vincula a ella; sin guía, deja la que ya tuvieran. */
    completeReceptions(ids: string[], deliveryNoteId: string | null, completedAt: Date): Promise<void>;
}

/** Puerto: cerrar tandas de recepciones y consultarlas. */
export interface ReceptionBatchRepository {
    transaction<T>(work: (uow: ReceptionBatchUnitOfWork) => Promise<T>): Promise<T>;
    /** Las más recientes primero. */
    list(filter: ReceptionFilter): Promise<ReceptionListItem[]>;
    /** Una recepción con todo lo suyo; null si no existe. */
    findDetail(id: string): Promise<ReceptionDetail | null>;
    /** Las cifras de las tarjetas; `since` es el inicio del día de quien consulta (la zona horaria la sabe el cliente). */
    summary(since: Date): Promise<ReceptionSummary>;
}

export const ReceptionBatchRepository = Symbol('RECEPTION_BATCH_REPOSITORY');
