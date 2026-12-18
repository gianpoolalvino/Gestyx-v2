import type { ReceptionChecklist, VehicleReception } from '@gestyx/contracts-inventory';
import { NewVehicleEvent } from '../../vehicles/vehicle-event';
import { ArrivalStatus } from '../domain/arrival-status';

/** Un arrival ya bloqueado para recibirlo: lo que hace falta para decidir y para crear el vehículo. */
export interface ArrivalToReceive {
    id: string;
    vin: string;
    status: ArrivalStatus;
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
    warehouseDmsId: string | null;
    lastSeenAt: Date;
}

export interface NewVehicle {
    vin: string;
    engineNumber: string | null;
    plate: string | null;
    brandCode: string;
    brand: string | null;
    modelCode: string | null;
    model: string | null;
    modelYear: number | null;
    mileage: number | null;
    colorCode: string | null;
    color: string | null;
    warehouseId: string;
    locationId: string;
    boxId: string | null;
    syncedAt: Date;
}

export interface NewReception {
    arrivalId: string;
    vehicleId: string;
    locationId: string;
    boxId: string | null;
    mileage: number | null;
    receivedByEmail: string | null;
    receivedAt: Date;
    notes: string | null;
    checklist: ReceptionChecklist | null;
    /** Guía con la que llegó; null si no se indicó (la guía es opcional). */
    deliveryNoteId: string | null;
}

/**
 * Todo lo que se hace DENTRO de la transacción de una recepción. La implementación (TypeORM) garantiza que
 * todo comparte la misma transacción: o se guarda todo, o no se guarda nada.
 */
export interface ReceptionUnitOfWork {
    /** Busca el arrival y **lo bloquea** (`FOR UPDATE`) hasta que termine la transacción; null si no existe. */
    lockArrival(arrivalId: string): Promise<ArrivalToReceive | null>;
    findLocation(locationId: string): Promise<{ id: string; warehouseId: string } | null>;
    findBox(boxId: string): Promise<{ id: string; locationId: string } | null>;
    /** El id en Gestyx de la bodega que tiene ese código del DMS; null si Gestyx aún no la tiene. */
    findWarehouseIdByDmsId(dmsId: string): Promise<string | null>;
    vehicleExists(vin: string): Promise<boolean>;
    /** El id de la guía con ese número (ya normalizado): la crea si no existe, sin fallar si otra persona la crea a la vez. */
    findOrCreateDeliveryNote(number: string, uploadedByEmail: string | null): Promise<string>;
    createVehicle(vehicle: NewVehicle): Promise<string>;
    createReception(reception: NewReception): Promise<VehicleReception>;
    /** Escribe un evento en el diario del vehículo, dentro de la misma transacción. */
    recordVehicleEvent(event: NewVehicleEvent): Promise<void>;
    markArrivalRegistered(arrivalId: string, vehicleId: string): Promise<void>;
}

/** Puerto: ejecuta un trabajo dentro de una transacción. Si el trabajo lanza un error, se deshace todo. */
export interface ReceptionRepository {
    transaction<T>(work: (uow: ReceptionUnitOfWork) => Promise<T>): Promise<T>;
}

export const ReceptionRepository = Symbol('RECEPTION_REPOSITORY');
