import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { Vehicle, VehicleEvent } from '@gestyx/contracts-inventory';
import { BoxEntity } from '../boxes/box.entity';
import { VehicleEntity } from './vehicle.entity';
import { VehicleEventEntity } from './vehicle-event.entity';
import { toVehicleEvent } from './vehicle-event.mapper';
import { toVehicle } from './vehicle.mapper';

export interface VehicleFilters {
    warehouseId?: string;
    locationId?: string;
    /** Texto a buscar dentro del VIN, la placa o el número de motor. */
    search?: string;
    limit: number;
}

@Injectable()
export class VehiclesService {
    constructor(
        @InjectRepository(VehicleEntity)
        private readonly repository: Repository<VehicleEntity>,
        @InjectRepository(BoxEntity)
        private readonly boxes: Repository<BoxEntity>,
        @InjectRepository(VehicleEventEntity)
        private readonly events: Repository<VehicleEventEntity>,
    ) {}

    async findAll(filters: VehicleFilters): Promise<Vehicle[]> {
        const query = this.repository
            .createQueryBuilder('v')
            // Un vehículo cuyo registro sigue abierto no se muestra hasta cerrar la tanda. Se pregunta por «abierta»
            // y no por «cerrada» para que los vehículos sin recepción (los anteriores a este flujo) sigan visibles.
            .where(`NOT EXISTS (SELECT 1 FROM vehicle_receptions r WHERE r.vehicle_id = v.id AND r.status = 'in_progress')`)
            .orderBy('v.vin', 'ASC')
            .take(filters.limit);
        if (filters.warehouseId) {
            query.andWhere('v.warehouse_id = :warehouseId', { warehouseId: filters.warehouseId });
        }
        if (filters.locationId) {
            query.andWhere('v.location_id = :locationId', { locationId: filters.locationId });
        }
        if (filters.search) {
            query.andWhere('(v.vin ILIKE :q OR v.plate ILIKE :q OR v.engine_number ILIKE :q)', {
                q: `%${filters.search}%`,
            });
        }
        return (await query.getMany()).map(toVehicle);
    }

    async findOne(id: string): Promise<Vehicle> {
        return toVehicle(await this.getEntity(id));
    }

    /**
     * Asigna (o quita, con `null`) el box del vehículo. El box debe ser de la ubicación donde está el vehículo.
     * Si el box cambia, queda un evento `box_changed` en el diario, en la misma transacción.
     */
    async assignBox(id: string, boxId: string | null, actorEmail: string | null = null): Promise<Vehicle> {
        return this.repository.manager.transaction(async (manager) => {
            // Se bloquea la fila del vehículo: así el "box anterior" del evento es siempre el real.
            const entity = await manager.findOne(VehicleEntity, { where: { id }, lock: { mode: 'pessimistic_write' } });
            if (!entity) {
                throw new NotFoundException(`Vehicle with id ${id} not found`);
            }
            if (boxId !== null) {
                const box = await manager.findOneBy(BoxEntity, { id: boxId });
                if (!box) {
                    throw new NotFoundException(`Box with id ${boxId} not found`);
                }
                if (box.locationId !== entity.locationId) {
                    throw new BadRequestException('El box no pertenece a la ubicación donde está el vehículo');
                }
            }
            if (entity.boxId === boxId) {
                return toVehicle(entity); // sin cambio, sin evento
            }
            const fromBoxId = entity.boxId;
            entity.boxId = boxId;
            const saved = await manager.save(entity);
            await manager.save(
                manager.create(VehicleEventEntity, {
                    vehicleId: id,
                    type: 'box_changed',
                    occurredAt: new Date(),
                    actorEmail,
                    fromBoxId,
                    toBoxId: boxId,
                }),
            );
            return toVehicle(saved);
        });
    }

    /** El diario del vehículo, del más reciente al más antiguo. */
    async findEvents(id: string): Promise<VehicleEvent[]> {
        await this.getEntity(id);
        const events = await this.events.find({ where: { vehicleId: id }, order: { occurredAt: 'DESC', createdAt: 'DESC' } });
        return events.map(toVehicleEvent);
    }

    private async getEntity(id: string): Promise<VehicleEntity> {
        const entity = await this.repository.findOneBy({ id });
        if (!entity) {
            throw new NotFoundException(`Vehicle with id ${id} not found`);
        }
        return entity;
    }
}
