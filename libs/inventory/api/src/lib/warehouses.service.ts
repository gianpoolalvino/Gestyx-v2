import {Injectable, NotFoundException} from '@nestjs/common';
import {InjectRepository} from '@nestjs/typeorm';
import {Repository} from 'typeorm';
import type {Warehouse} from '@gestyx/contracts-inventory';
import {toWarehouse} from './warehouse.mapper';
import { WarehouseEntity } from './warehouse.entity';

@Injectable()
export class WarehousesService{
    constructor(
        @InjectRepository(WarehouseEntity)
        private readonly repository: Repository<WarehouseEntity>
    ) {}

    async findAll(): Promise<Warehouse[]> {
        const entities = await this.repository.find({order: {name: 'ASC'}});
        return entities.map(toWarehouse);
    }

    async findOne(id: string): Promise<Warehouse> {
        const entity = await this.repository.findOne({ where: { id } });
        if (!entity) {
            throw new NotFoundException(`Warehouse with id ${id} not found`);
        }
        return toWarehouse(entity);
    }

}