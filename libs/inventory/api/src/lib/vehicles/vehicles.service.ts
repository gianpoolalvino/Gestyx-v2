import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { Vehicle } from '@gestyx/contracts-inventory';
import { BoxEntity } from '../boxes/box.entity';
import { VehicleEntity } from './vehicle.entity';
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
    ) {}

    async findAll(filters: VehicleFilters): Promise<Vehicle[]> {
        const query = this.repository.createQueryBuilder('v').orderBy('v.vin', 'ASC').take(filters.limit);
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

    /** Asigna (o quita, con `null`) el box del vehículo. El box debe ser de la ubicación donde está el vehículo. */
    async assignBox(id: string, boxId: string | null): Promise<Vehicle> {
        const entity = await this.getEntity(id);
        if (boxId !== null) {
            const box = await this.boxes.findOneBy({ id: boxId });
            if (!box) {
                throw new NotFoundException(`Box with id ${boxId} not found`);
            }
            if (box.locationId !== entity.locationId) {
                throw new BadRequestException('El box no pertenece a la ubicación donde está el vehículo');
            }
        }
        entity.boxId = boxId;
        return toVehicle(await this.repository.save(entity));
    }

    private async getEntity(id: string): Promise<VehicleEntity> {
        const entity = await this.repository.findOneBy({ id });
        if (!entity) {
            throw new NotFoundException(`Vehicle with id ${id} not found`);
        }
        return entity;
    }
}
