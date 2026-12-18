import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager, FindOptionsWhere, ILike, QueryFailedError, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import type { VehicleTransfer } from '@gestyx/contracts-inventory';
import { BoxEntity } from '../../boxes/box.entity';
import { LocationEntity } from '../../locations/location.entity';
import { VehicleReceptionEntity } from '../../arrivals/infrastructure/vehicle-reception.entity';
import { NewVehicleEvent } from '../../vehicles/vehicle-event';
import { VehicleEntity } from '../../vehicles/vehicle.entity';
import { VehicleEventEntity } from '../../vehicles/vehicle-event.entity';
import { TransferError } from '../application/transfer-error';
import {
    NewTransfer,
    PendingTransfer,
    TransferFilter,
    TransferRepository,
    TransferUnitOfWork,
    VehicleToTransfer,
} from '../application/transfer.repository';
import { toVehicleTransfer } from './transfer.mapper';
import { VehicleTransferEntity } from './vehicle-transfer.entity';

const UNIQUE_VIOLATION = '23505';
const RELATIONS = { vehicle: true, fromLocation: true, fromBox: true, toLocation: true, toBox: true } as const;

/** Todo lo que se hace con este `manager` comparte la misma transacción. */
class TypeOrmTransferUnitOfWork implements TransferUnitOfWork {
    constructor(private readonly manager: EntityManager) {}

    async lockVehicle(vehicleId: string): Promise<VehicleToTransfer | null> {
        const vehicle = await this.manager.findOne(VehicleEntity, { where: { id: vehicleId }, lock: { mode: 'pessimistic_write' } });
        return vehicle ? { id: vehicle.id, warehouseId: vehicle.warehouseId, locationId: vehicle.locationId, boxId: vehicle.boxId } : null;
    }

    async hasOpenReception(vehicleId: string): Promise<boolean> {
        return this.manager.exists(VehicleReceptionEntity, { where: { vehicleId, status: 'in_progress' } });
    }

    async findLocation(locationId: string): Promise<{ id: string; warehouseId: string } | null> {
        const location = await this.manager.findOneBy(LocationEntity, { id: locationId });
        return location ? { id: location.id, warehouseId: location.warehouseId } : null;
    }

    async findBox(boxId: string): Promise<{ id: string; locationId: string } | null> {
        const box = await this.manager.findOneBy(BoxEntity, { id: boxId });
        return box ? { id: box.id, locationId: box.locationId } : null;
    }

    async supersedePending(vehicleId: string): Promise<void> {
        await this.manager.update(VehicleTransferEntity, { vehicleId, status: 'in_transit' }, { status: 'superseded' });
    }

    async createTransfer(transfer: NewTransfer): Promise<string> {
        const saved = await this.manager.save(this.manager.create(VehicleTransferEntity, { ...transfer, status: 'in_transit' }));
        return saved.id;
    }

    async moveVehicle(vehicleId: string, locationId: string, boxId: string | null): Promise<void> {
        await this.manager.update(VehicleEntity, { id: vehicleId }, { locationId, boxId });
    }

    async lockTransfer(transferId: string): Promise<PendingTransfer | null> {
        const transfer = await this.manager.findOne(VehicleTransferEntity, { where: { id: transferId }, lock: { mode: 'pessimistic_write' } });
        return transfer ? { id: transfer.id, vehicleId: transfer.vehicleId, status: transfer.status, toLocationId: transfer.toLocationId, toBoxId: transfer.toBoxId } : null;
    }

    async markReceived(transferId: string, receivedAt: Date, receivedByEmail: string | null, receiveNotes: string | null): Promise<void> {
        await this.manager.update(VehicleTransferEntity, { id: transferId }, { status: 'received', receivedAt, receivedByEmail, receiveNotes });
    }

    async recordVehicleEvent(event: NewVehicleEvent): Promise<void> {
        await this.manager.save(this.manager.create(VehicleEventEntity, event));
    }
}

@Injectable()
export class TypeOrmTransferRepository implements TransferRepository {
    constructor(
        private readonly dataSource: DataSource,
        @InjectRepository(VehicleTransferEntity) private readonly transfers: Repository<VehicleTransferEntity>,
    ) {}

    async transaction<T>(work: (uow: TransferUnitOfWork) => Promise<T>): Promise<T> {
        try {
            // Si `work` lanza un error, TypeORM deshace la transacción completa.
            return await this.dataSource.transaction((manager) => work(new TypeOrmTransferUnitOfWork(manager)));
        } catch (error) {
            // Última defensa: si aun así la base rechaza un duplicado (un UNIQUE), se traduce a un error legible.
            if (error instanceof QueryFailedError && (error.driverError as { code?: string }).code === UNIQUE_VIOLATION) {
                throw new TransferError('duplicate_transfer');
            }
            throw error;
        }
    }

    async list(filter: TransferFilter): Promise<VehicleTransfer[]> {
        const where: FindOptionsWhere<VehicleTransferEntity> = {};
        if (filter.status) where.status = filter.status;
        if (filter.toLocationId) where.toLocationId = filter.toLocationId;
        if (filter.fromLocationId) where.fromLocationId = filter.fromLocationId;
        if (filter.vehicleId) where.vehicleId = filter.vehicleId;
        if (filter.search) where.vehicle = { vin: ILike(`%${filter.search.replace(/[%_\\]/g, '\\$&')}%`) };
        // Una ubicación como origen o como destino: dos condiciones alternativas, cada una con el resto de los filtros.
        const conditions: FindOptionsWhere<VehicleTransferEntity>[] = filter.locationId
            ? [{ ...where, fromLocationId: filter.locationId }, { ...where, toLocationId: filter.locationId }]
            : [where];
        const rows = await this.transfers.find({ where: conditions, relations: RELATIONS, order: { sentAt: 'DESC', createdAt: 'DESC' }, take: filter.limit });
        return rows.map(toVehicleTransfer);
    }

    async findOne(id: string): Promise<VehicleTransfer | null> {
        const row = await this.transfers.findOne({ where: { id }, relations: RELATIONS });
        return row ? toVehicleTransfer(row) : null;
    }
}
