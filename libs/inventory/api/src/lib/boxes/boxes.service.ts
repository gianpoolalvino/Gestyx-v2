import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { Box } from '@gestyx/contracts-inventory';
import { LocationEntity } from '../locations/location.entity';
import { BoxEntity } from './box.entity';
import { toBox } from './box.mapper';
import { CreateBoxDto } from './dto/create-box.dto';
import { UpdateBoxDto } from './dto/update-box.dto';

@Injectable()
export class BoxesService {
    constructor(
        @InjectRepository(BoxEntity)
        private readonly repository: Repository<BoxEntity>,
        @InjectRepository(LocationEntity)
        private readonly locations: Repository<LocationEntity>,
    ) {}

    /** Todos los box, o solo los de una ubicación si se pasa `locationId` (id de Gestyx). */
    async findAll(locationId?: string): Promise<Box[]> {
        const entities = await this.repository.find({
            where: locationId ? { locationId } : {},
            order: { name: 'ASC' },
        });
        return entities.map(toBox);
    }

    async findOne(id: string): Promise<Box> {
        return toBox(await this.getEntity(id));
    }

    async create(dto: CreateBoxDto): Promise<Box> {
        if (!(await this.locations.existsBy({ id: dto.locationId }))) {
            throw new NotFoundException(`Location with id ${dto.locationId} not found`);
        }
        const name = dto.name.trim();
        await this.assertNameFree(dto.locationId, name);
        const entity = await this.repository.save(
            this.repository.create({
                locationId: dto.locationId,
                name,
                isActive: dto.isActive ?? true,
            }),
        );
        return toBox(entity);
    }

    async update(id: string, dto: UpdateBoxDto): Promise<Box> {
        const entity = await this.getEntity(id);
        if (dto.name !== undefined) {
            const name = dto.name.trim();
            if (name !== entity.name) {
                await this.assertNameFree(entity.locationId, name);
            }
            entity.name = name;
        }
        if (dto.isActive !== undefined) {
            entity.isActive = dto.isActive;
        }
        return toBox(await this.repository.save(entity));
    }

    private async getEntity(id: string): Promise<BoxEntity> {
        const entity = await this.repository.findOneBy({ id });
        if (!entity) {
            throw new NotFoundException(`Box with id ${id} not found`);
        }
        return entity;
    }

    private async assertNameFree(locationId: string, name: string): Promise<void> {
        if (await this.repository.existsBy({ locationId, name })) {
            throw new ConflictException(`Ya existe un box llamado «${name}» en esa ubicación`);
        }
    }
}
