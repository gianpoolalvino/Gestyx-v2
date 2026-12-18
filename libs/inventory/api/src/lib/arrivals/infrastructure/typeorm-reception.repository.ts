import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager, QueryFailedError } from 'typeorm';
import type { VehicleReception } from '@gestyx/contracts-inventory';
import { ReceptionError } from '../application/reception-error';
import {
    ArrivalToReceive,
    NewReception,
    NewVehicle,
    ReceptionRepository,
    ReceptionUnitOfWork,
} from '../application/reception.repository';
import { BoxEntity } from '../../boxes/box.entity';
import { DeliveryNoteEntity } from '../../delivery-notes/delivery-note.entity';
import { LocationEntity } from '../../locations/location.entity';
import { VehicleEntity } from '../../vehicles/vehicle.entity';
import { VehicleEventEntity } from '../../vehicles/vehicle-event.entity';
import { NewVehicleEvent } from '../../vehicles/vehicle-event';
import { WarehouseEntity } from '../../warehouses/warehouse.entity';
import { toVehicleReception } from './arrival.mapper';
import { DmsVehicleArrivalEntity } from './dms-vehicle-arrival.entity';
import { VehicleReceptionEntity } from './vehicle-reception.entity';

/** Código de Postgres para «violación de una restricción única». */
const UNIQUE_VIOLATION = '23505';

/** Todo lo que se hace con este `manager` comparte la misma transacción. */
class TypeOrmReceptionUnitOfWork implements ReceptionUnitOfWork {
    constructor(private readonly manager: EntityManager) {}

    async lockArrival(arrivalId: string): Promise<ArrivalToReceive | null> {
        // pessimistic_write = `SELECT ... FOR UPDATE`: si otra transacción ya tiene este arrival, ésta ESPERA
        // hasta que la otra termine, y entonces lo lee ya actualizado (por ejemplo, ya registrado).
        const arrival = await this.manager.findOne(DmsVehicleArrivalEntity, {
            where: { id: arrivalId },
            lock: { mode: 'pessimistic_write' },
        });
        if (!arrival) {
            return null;
        }
        return {
            id: arrival.id,
            vin: arrival.vin,
            status: arrival.status,
            engineNumber: arrival.engineNumber,
            plate: arrival.plate,
            brandCode: arrival.brandCode,
            brand: arrival.brand,
            modelCode: arrival.modelCode,
            model: arrival.model,
            modelYear: arrival.modelYear,
            mileage: arrival.mileage,
            colorCode: arrival.colorCode,
            color: arrival.color,
            warehouseDmsId: arrival.warehouseDmsId,
            lastSeenAt: arrival.lastSeenAt,
        };
    }

    async findLocation(locationId: string): Promise<{ id: string; warehouseId: string } | null> {
        const location = await this.manager.findOne(LocationEntity, { where: { id: locationId } });
        return location ? { id: location.id, warehouseId: location.warehouseId } : null;
    }

    async findBox(boxId: string): Promise<{ id: string; locationId: string } | null> {
        const box = await this.manager.findOne(BoxEntity, { where: { id: boxId } });
        return box ? { id: box.id, locationId: box.locationId } : null;
    }

    async findWarehouseIdByDmsId(dmsId: string): Promise<string | null> {
        const warehouse = await this.manager.findOne(WarehouseEntity, { where: { dmsId } });
        return warehouse?.id ?? null;
    }

    vehicleExists(vin: string): Promise<boolean> {
        return this.manager.exists(VehicleEntity, { where: { vin } });
    }

    async createVehicle(vehicle: NewVehicle): Promise<string> {
        const saved = await this.manager.save(this.manager.create(VehicleEntity, vehicle));
        return saved.id;
    }

    async findOrCreateDeliveryNote(number: string, uploadedByEmail: string | null): Promise<string> {
        // `orIgnore` = INSERT ... ON CONFLICT DO NOTHING: si otra persona crea la misma guía a la vez, no falla.
        await this.manager.createQueryBuilder().insert().into(DeliveryNoteEntity).values({ number, uploadedByEmail }).orIgnore().execute();
        const note = await this.manager.findOneByOrFail(DeliveryNoteEntity, { number });
        return note.id;
    }

    async createReception(reception: NewReception): Promise<VehicleReception> {
        const saved = await this.manager.save(this.manager.create(VehicleReceptionEntity, { ...reception, status: 'in_progress', completedAt: null }));
        return toVehicleReception(saved);
    }

    async recordVehicleEvent(event: NewVehicleEvent): Promise<void> {
        await this.manager.save(this.manager.create(VehicleEventEntity, event));
    }

    async markArrivalRegistered(arrivalId: string, vehicleId: string): Promise<void> {
        await this.manager.update(DmsVehicleArrivalEntity, arrivalId, { status: 'registered', vehicleId });
    }
}

@Injectable()
export class TypeOrmReceptionRepository implements ReceptionRepository {
    constructor(private readonly dataSource: DataSource) {}

    async transaction<T>(work: (uow: ReceptionUnitOfWork) => Promise<T>): Promise<T> {
        try {
            // Si `work` lanza un error, TypeORM deshace la transacción completa.
            return await this.dataSource.transaction((manager) => work(new TypeOrmReceptionUnitOfWork(manager)));
        } catch (error) {
            // Última defensa: si aun así la base rechaza un duplicado (un UNIQUE), se traduce a un error legible.
            if (error instanceof QueryFailedError && (error.driverError as { code?: string }).code === UNIQUE_VIOLATION) {
                throw new ReceptionError('duplicate_reception');
            }
            throw error;
        }
    }
}
