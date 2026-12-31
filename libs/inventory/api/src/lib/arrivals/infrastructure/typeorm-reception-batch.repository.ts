import { ReceptionPhotoEntity } from '../../reception-photos/reception-photo.entity';
import { toReceptionPhoto } from '../../reception-photos/reception-photos.service';
import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager, In } from 'typeorm';
import type { ReceptionDetail, ReceptionListItem, ReceptionStatus, ReceptionSummary } from '@gestyx/contracts-inventory';
import {
    EditableReception,
    ReceptionBatchRepository,
    ReceptionBatchUnitOfWork,
    ReceptionFilter,
} from '../application/reception-batch.repository';
import { DeliveryNoteEntity } from '../../delivery-notes/delivery-note.entity';
import { ReceptionPatch } from '../domain/reception-edit';
import { NewVehicleEvent } from '../../vehicles/vehicle-event';
import { VehicleEntity } from '../../vehicles/vehicle.entity';
import { VehicleEventEntity } from '../../vehicles/vehicle-event.entity';
import { toVehicleReception } from './arrival.mapper';
import { DmsVehicleArrivalEntity } from './dms-vehicle-arrival.entity';
import { VehicleReceptionEntity } from './vehicle-reception.entity';

/** Todo lo que se hace con este `manager` comparte la misma transacción. */
class TypeOrmReceptionBatchUnitOfWork implements ReceptionBatchUnitOfWork {
    constructor(private readonly manager: EntityManager) {}

    async lockReceptions(ids: string[]): Promise<{ id: string; status: ReceptionStatus; vin: string }[]> {
        // Siempre en el mismo orden (por id): dos cierres a la vez no se esperan entre sí en círculo (deadlock).
        const receptions = await this.manager.find(VehicleReceptionEntity, {
            where: { id: In(ids) },
            order: { id: 'ASC' },
            lock: { mode: 'pessimistic_write' },
        });
        // Los VIN se piden aparte: `FOR UPDATE` no se puede combinar con un join externo.
        const vehicles = await this.manager.find(VehicleEntity, { where: { id: In(receptions.map((reception) => reception.vehicleId)) } });
        const vinById = new Map(vehicles.map((vehicle) => [vehicle.id, vehicle.vin]));
        return receptions.map((reception) => ({ id: reception.id, status: reception.status, vin: vinById.get(reception.vehicleId) ?? '' }));
    }

    async lockReceptionForEdit(id: string): Promise<EditableReception | null> {
        const reception = await this.manager.findOne(VehicleReceptionEntity, { where: { id }, lock: { mode: 'pessimistic_write' } });
        if (!reception) {
            return null;
        }
        const vehicle = await this.manager.findOneBy(VehicleEntity, { id: reception.vehicleId });
        return {
            id: reception.id,
            vehicleId: reception.vehicleId,
            mileage: reception.mileage,
            notes: reception.notes,
            checklist: reception.checklist,
            vehicleMileage: vehicle?.mileage ?? null,
        };
    }

    async updateReception(id: string, changes: ReceptionPatch): Promise<void> {
        await this.manager.update(VehicleReceptionEntity, { id }, changes);
    }

    async updateVehicleMileage(vehicleId: string, mileage: number | null): Promise<void> {
        await this.manager.update(VehicleEntity, { id: vehicleId }, { mileage });
    }

    async recordVehicleEvent(event: NewVehicleEvent): Promise<void> {
        await this.manager.save(this.manager.create(VehicleEventEntity, event));
    }

    async findOrCreateDeliveryNote(number: string, uploadedByEmail: string | null): Promise<string> {
        // `orIgnore` = INSERT ... ON CONFLICT DO NOTHING: si otra persona crea la misma guía a la vez, no falla.
        await this.manager
            .createQueryBuilder()
            .insert()
            .into(DeliveryNoteEntity)
            .values({ number, uploadedByEmail })
            .orIgnore()
            .execute();
        const note = await this.manager.findOneByOrFail(DeliveryNoteEntity, { number });
        return note.id;
    }

    async completeReceptions(ids: string[], deliveryNoteId: string | null, completedAt: Date): Promise<void> {
        // Sin guía nueva se conserva la que cada recepción ya tenía (se pudo indicar al registrarla).
        await this.manager.update(VehicleReceptionEntity, { id: In(ids) }, { status: 'completed', completedAt, ...(deliveryNoteId ? { deliveryNoteId } : {}) });
    }
}

@Injectable()
export class TypeOrmReceptionBatchRepository implements ReceptionBatchRepository {
    constructor(private readonly dataSource: DataSource) {}

    transaction<T>(work: (uow: ReceptionBatchUnitOfWork) => Promise<T>): Promise<T> {
        return this.dataSource.transaction((manager) => work(new TypeOrmReceptionBatchUnitOfWork(manager)));
    }

    async list(filter: ReceptionFilter): Promise<ReceptionListItem[]> {
        const query = this.dataSource
            .getRepository(VehicleReceptionEntity)
            .createQueryBuilder('r')
            .innerJoinAndSelect('r.vehicle', 'v')
            .leftJoinAndSelect('r.location', 'l')
            .leftJoinAndSelect('l.warehouse', 'w')
            .leftJoinAndSelect('r.box', 'b')
            .where('1 = 1')
            .orderBy('r.received_at', 'DESC')
            .addOrderBy('v.vin', 'ASC')
            .take(filter.limit);
        if (filter.status) {
            query.andWhere('r.status = :status', { status: filter.status });
        }
        if (filter.from) {
            query.andWhere('r.received_at >= :from', { from: filter.from });
        }
        if (filter.to) {
            query.andWhere('r.received_at < :to', { to: filter.to });
        }
        const receptions = await query.getMany();
        return receptions.map((reception) => {
            const vehicle = reception.vehicle;
            if (!vehicle) {
                throw new Error(`La recepción ${reception.id} no trae su vehículo`); // no pasa: el join es interno
            }
            return { ...toVehicleReception(reception), vin: vehicle.vin, plate: vehicle.plate, brand: vehicle.brand,
                model: vehicle.model,
                color: vehicle.color,
                warehouseId: reception.location?.warehouseId ?? '',
                warehouseName: reception.location?.warehouse?.name ?? null,
                locationName: reception.location?.name ?? null,
                boxName: reception.box?.name ?? null,
            };
        });
    }

    async findDetail(id: string): Promise<ReceptionDetail | null> {
        const reception = await this.dataSource.getRepository(VehicleReceptionEntity).findOne({
            where: { id },
            relations: { vehicle: true, location: { warehouse: true }, box: true, deliveryNote: true },
        });
        const vehicle = reception?.vehicle;
        if (!reception || !vehicle) {
            return null;
        }
        const events = await this.dataSource.getRepository(VehicleEventEntity).find({
            where: { vehicleId: vehicle.id },
            relations: { fromLocation: true, toLocation: true, toBox: true, fromBox: true },
            order: { occurredAt: 'ASC', createdAt: 'ASC' },
        });
        const photos = await this.dataSource.getRepository(ReceptionPhotoEntity).find({ where: { receptionId: id }, order: { position: 'ASC' } });
        const note = reception.deliveryNote;
        const siblings = note
            ? await this.dataSource.getRepository(VehicleReceptionEntity).find({ where: { deliveryNoteId: note.id }, relations: { vehicle: true }, order: { receivedAt: 'ASC' } })
            : [];
        return {
            ...toVehicleReception(reception),
            vin: vehicle.vin,
            plate: vehicle.plate,
            brand: vehicle.brand,
            model: vehicle.model,
            color: vehicle.color,
            engineNumber: vehicle.engineNumber,
            modelYear: vehicle.modelYear,
            warehouseId: reception.location?.warehouseId ?? '',
            warehouseName: reception.location?.warehouse?.name ?? null,
            locationName: reception.location?.name ?? null,
            boxName: reception.box?.name ?? null,
            photos: photos.map(toReceptionPhoto),
            deliveryNote: note
                ? {
                      id: note.id,
                      number: note.number,
                      fileName: note.fileName,
                      fileMime: note.fileMime,
                      hasFile: note.fileKey !== null,
                      uploadedByEmail: note.uploadedByEmail,
                      createdAt: note.createdAt.toISOString(),
                      vehicles: siblings.map((sibling) => ({ receptionId: sibling.id, vin: sibling.vehicle?.vin ?? '', brand: sibling.vehicle?.brand ?? null, model: sibling.vehicle?.model ?? null })),
                  }
                : null,
            events: events.map((event) => ({
                id: event.id,
                type: event.type,
                occurredAt: event.occurredAt.toISOString(),
                actorEmail: event.actorEmail,
                fromLocationName: event.fromLocation?.name ?? null,
                fromBoxName: event.fromBox?.name ?? null,
                toLocationName: event.toLocation?.name ?? null,
                toBoxName: event.toBox?.name ?? null,
                notes: event.notes,
            })),
        };
    }

    async summary(since: Date): Promise<ReceptionSummary> {
        const receptions = this.dataSource.getRepository(VehicleReceptionEntity);
        const arrivals = this.dataSource.getRepository(DmsVehicleArrivalEntity);
        const [receivedSince, inProgress, pendingArrivals, needsReview] = await Promise.all([
            receptions.createQueryBuilder('r').where('r.received_at >= :since', { since }).getCount(),
            receptions.countBy({ status: 'in_progress' }),
            arrivals.countBy({ status: In(['pending', 'needs_review']) }),
            arrivals.countBy({ status: 'needs_review' }),
        ]);
        return { receivedSince, inProgress, pendingArrivals, needsReview };
    }
}
