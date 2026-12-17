import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiParam, ApiTags } from '@nestjs/swagger';
import type { Warehouse } from '@gestyx/contracts-inventory';
import { WarehousesService } from './warehouses.service';

@ApiTags('warehouses')
@Controller('warehouses')
export class WarehousesController {
    constructor(private readonly warehousesService: WarehousesService) {}

    @Get()
    async findAll(): Promise<Warehouse[]> {
        return this.warehousesService.findAll();
    }

    @Get(':id')
    @ApiParam({ name: 'id', description: 'Id de la bodega en Gestyx (UUID)', format: 'uuid' })
    async findOne(@Param('id', new ParseUUIDPipe()) id: string): Promise<Warehouse> {
        return this.warehousesService.findOne(id);
    }
}
