import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { RequestType } from '@gestyx/contracts-inventory';
import { CreateRequestTypeDto } from './dto/create-request-type.dto';
import { UpdateRequestTypeDto } from './dto/update-request-type.dto';
import { RequestTypeEntity } from './request-type.entity';
import { toRequestType } from './request-type.mapper';
import { checkRequestTypeTerms } from './request-type-terms';

@Injectable()
export class RequestTypesService {
    constructor(@InjectRepository(RequestTypeEntity) private readonly repository: Repository<RequestTypeEntity>) {}

    /** Los tipos, por nombre. Con `onlyActive` solo los que se pueden usar en solicitudes nuevas. */
    async findAll(onlyActive = false): Promise<RequestType[]> {
        const entities = await this.repository.find({ where: onlyActive ? { isActive: true } : {}, order: { name: 'ASC' } });
        return entities.map(toRequestType);
    }

    async findOne(id: string): Promise<RequestType> {
        return toRequestType(await this.getEntity(id));
    }

    async create(dto: CreateRequestTypeDto): Promise<RequestType> {
        this.assertTerms(dto);
        const name = dto.name.trim();
        if (await this.repository.existsBy({ code: dto.code })) {
            throw new ConflictException(`Ya existe un tipo con el código «${dto.code}»`);
        }
        await this.assertNameFree(name);
        const entity = await this.repository.save(
            this.repository.create({
                code: dto.code,
                name,
                dueDays: dto.dueDays,
                firstAlertDays: dto.firstAlertDays,
                finalAlertDays: dto.finalAlertDays,
                isActive: dto.isActive ?? true,
            }),
        );
        return toRequestType(entity);
    }

    async update(id: string, dto: UpdateRequestTypeDto): Promise<RequestType> {
        const entity = await this.getEntity(id);
        if (dto.name !== undefined) {
            const name = dto.name.trim();
            if (name !== entity.name) {
                await this.assertNameFree(name);
            }
            entity.name = name;
        }
        // Los plazos se validan juntos, con lo que ya había: cambiar solo uno no puede dejarlos incoherentes.
        const terms = {
            dueDays: dto.dueDays ?? entity.dueDays,
            firstAlertDays: dto.firstAlertDays ?? entity.firstAlertDays,
            finalAlertDays: dto.finalAlertDays ?? entity.finalAlertDays,
        };
        this.assertTerms(terms);
        Object.assign(entity, terms);
        if (dto.isActive !== undefined) {
            entity.isActive = dto.isActive;
        }
        return toRequestType(await this.repository.save(entity));
    }

    private assertTerms(terms: { dueDays: number; firstAlertDays: number; finalAlertDays: number }): void {
        const problem = checkRequestTypeTerms(terms);
        if (problem) {
            throw new BadRequestException(problem);
        }
    }

    private async getEntity(id: string): Promise<RequestTypeEntity> {
        const entity = await this.repository.findOneBy({ id });
        if (!entity) {
            throw new NotFoundException(`Request type with id ${id} not found`);
        }
        return entity;
    }

    private async assertNameFree(name: string): Promise<void> {
        if (await this.repository.existsBy({ name })) {
            throw new ConflictException(`Ya existe un tipo llamado «${name}»`);
        }
    }
}
