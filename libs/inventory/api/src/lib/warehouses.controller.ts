import {Controller, Get, Param, ParseUUIDPipe} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { WarehousesService } from './warehouses.service';
import type {Warehouse} from '@gestyx/contracts-inventory';

@ApiTags('warehouses')
@Controller('warehouses')
export class WarehousesController {
    constructor(private readonly warehousesService: WarehousesService) {}

    @Get()
    async findAll(): Promise<Warehouse[]> {
        return this.warehousesService.findAll();
    }

    @Get(':id')
    async findOne(@Param('id de la bodega', new ParseUUIDPipe()) id: string): Promise<Warehouse> {
        return this.warehousesService.findOne(id);
    }
}