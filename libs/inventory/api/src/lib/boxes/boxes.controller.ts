import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Box } from '@gestyx/contracts-inventory';
import { BoxesService } from './boxes.service';
import { CreateBoxDto } from './dto/create-box.dto';
import { UpdateBoxDto } from './dto/update-box.dto';

@ApiTags('boxes')
@Controller('boxes')
export class BoxesController {
    constructor(private readonly boxesService: BoxesService) {}

    @Get()
    @ApiQuery({ name: 'locationId', required: false, description: 'Id de la ubicación en Gestyx (UUID)', type: String })
    async findAll(
        @Query('locationId', new ParseUUIDPipe({ optional: true })) locationId?: string,
    ): Promise<Box[]> {
        return this.boxesService.findAll(locationId);
    }

    @Get(':id')
    @ApiParam({ name: 'id', description: 'Id del box en Gestyx (UUID)', format: 'uuid' })
    async findOne(@Param('id', new ParseUUIDPipe()) id: string): Promise<Box> {
        return this.boxesService.findOne(id);
    }

    @Post()
    async create(@Body() dto: CreateBoxDto): Promise<Box> {
        return this.boxesService.create(dto);
    }

    @Patch(':id')
    @ApiParam({ name: 'id', description: 'Id del box en Gestyx (UUID)', format: 'uuid' })
    async update(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateBoxDto): Promise<Box> {
        return this.boxesService.update(id, dto);
    }
}
