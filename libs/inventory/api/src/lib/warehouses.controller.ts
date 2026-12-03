import {Controller, Get, Param, Post, ParseUUIDPipe} from '@nestjs/common';
import { ApiTags,ApiParam } from '@nestjs/swagger';
import { WarehousesService } from './warehouses.service';
import type {Warehouse, WarehouseSyncResult} from '@gestyx/contracts-inventory';
import { WarehouseSyncService } from './warehouse-sync.service';


@ApiTags('warehouses')
@Controller('warehouses')
export class WarehousesController {
    constructor(
        private readonly warehousesService: WarehousesService,
        private readonly syncService: WarehouseSyncService,
    ) {}

    @Get()
    async findAll(): Promise<Warehouse[]> {
        return this.warehousesService.findAll();
    }

    @Get(':id')
    @ApiParam({ name: 'id', description: 'Id de la bodega en Gestyx (UUID)', format: 'uuid' })
    async findOne(@Param('id', new ParseUUIDPipe()) id: string): Promise<Warehouse> {
        return this.warehousesService.findOne(id);
    }

    @Post('sync')
    sync(): Promise<WarehouseSyncResult> {
        return this.syncService.sync();
    }
}