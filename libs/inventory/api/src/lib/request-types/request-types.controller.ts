import { Body, Controller, Get, Param, ParseBoolPipe, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { RequestType } from '@gestyx/contracts-inventory';
import { CreateRequestTypeDto } from './dto/create-request-type.dto';
import { UpdateRequestTypeDto } from './dto/update-request-type.dto';
import { RequestTypesService } from './request-types.service';

@ApiTags('request-types')
@Controller('request-types')
export class RequestTypesController {
    constructor(private readonly service: RequestTypesService) {}

    @Get()
    @ApiQuery({ name: 'onlyActive', required: false, type: Boolean, description: 'Solo los que se pueden usar en solicitudes nuevas' })
    async findAll(@Query('onlyActive', new ParseBoolPipe({ optional: true })) onlyActive?: boolean): Promise<RequestType[]> {
        return this.service.findAll(onlyActive ?? false);
    }

    @Get(':id')
    @ApiParam({ name: 'id', description: 'Id del tipo en Gestyx (UUID)', format: 'uuid' })
    async findOne(@Param('id', new ParseUUIDPipe()) id: string): Promise<RequestType> {
        return this.service.findOne(id);
    }

    @Post()
    async create(@Body() dto: CreateRequestTypeDto): Promise<RequestType> {
        return this.service.create(dto);
    }

    @Patch(':id')
    @ApiParam({ name: 'id', description: 'Id del tipo en Gestyx (UUID)', format: 'uuid' })
    async update(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateRequestTypeDto): Promise<RequestType> {
        return this.service.update(id, dto);
    }
}
