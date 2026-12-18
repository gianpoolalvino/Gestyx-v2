import type { TransferStatus, VehicleTransfer } from '@gestyx/contracts-inventory';
import { NewVehicleEvent } from '../../vehicles/vehicle-event';

export interface VehicleToTransfer {
    id: string;
    warehouseId: string | null;
    locationId: string | null;
    boxId: string | null;
}

export interface NewTransfer {
    vehicleId: string;
    fromLocationId: string;
    fromBoxId: string | null;
    toLocationId: string;
    toBoxId: string | null;
    sentAt: Date;
    sentByEmail: string | null;
    carrier: string | null;
    driver: string | null;
    truckPlate: string | null;
    notes: string | null;
}

export interface PendingTransfer {
    id: string;
    vehicleId: string;
    status: TransferStatus;
    toLocationId: string;
    toBoxId: string | null;
}

export interface TransferFilter {
    status?: TransferStatus;
    toLocationId?: string;
    fromLocationId?: string;
    /** La ubicación como origen **o** destino (para el historial de un sitio). */
    locationId?: string;
    vehicleId?: string;
    /** Texto dentro del VIN. */
    search?: string;
    limit: number;
}

/** Todo lo que se hace DENTRO de la transacción de enviar o recibir un traslado. */
export interface TransferUnitOfWork {
    /** Busca el vehículo y **lo bloquea** (`FOR UPDATE`) hasta que termine la transacción; null si no existe. */
    lockVehicle(vehicleId: string): Promise<VehicleToTransfer | null>;
    hasOpenReception(vehicleId: string): Promise<boolean>;
    findLocation(locationId: string): Promise<{ id: string; warehouseId: string } | null>;
    findBox(boxId: string): Promise<{ id: string; locationId: string } | null>;
    /** Cierra como `superseded` el traslado sin confirmar del vehículo (si lo hay), porque ya sale otro. */
    supersedePending(vehicleId: string): Promise<void>;
    createTransfer(transfer: NewTransfer): Promise<string>;
    moveVehicle(vehicleId: string, locationId: string, boxId: string | null): Promise<void>;
    /** Busca el traslado y **lo bloquea**; null si no existe. */
    lockTransfer(transferId: string): Promise<PendingTransfer | null>;
    markReceived(transferId: string, receivedAt: Date, receivedByEmail: string | null, receiveNotes: string | null): Promise<void>;
    recordVehicleEvent(event: NewVehicleEvent): Promise<void>;
}

/** Puerto: ejecuta un trabajo dentro de una transacción (si lanza un error, se deshace todo) y consulta traslados. */
export interface TransferRepository {
    transaction<T>(work: (uow: TransferUnitOfWork) => Promise<T>): Promise<T>;
    list(filter: TransferFilter): Promise<VehicleTransfer[]>;
    findOne(id: string): Promise<VehicleTransfer | null>;
}

export const TransferRepository = Symbol('TRANSFER_REPOSITORY');
