import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { Location } from '@gestyx/contracts-inventory';
import { LocationEntity } from './location.entity';
import { toLocation } from './location.mapper';

@Injectable()
export class LocationsService {
    constructor(
        @InjectRepository(LocationEntity)
        private readonly repository: Repository<LocationEntity>,
    ) {}

    /** Todas las ubicaciones, o solo las de una bodega si se pasa `warehouseId` (id de Gestyx). */
    async findAll(warehouseId?: string): Promise<Location[]> {
        const entities = await this.repository.find({
            where: warehouseId ? { warehouseId } : {},
            order: { name: 'ASC' },
        });
        return entities.map(toLocation);
    }
}
