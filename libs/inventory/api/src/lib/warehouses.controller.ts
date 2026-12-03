import {BadGatewayException, Controller, Get, Param, Post, ParseUUIDPipe} from '@nestjs/common';
import { ApiBadGatewayResponse, ApiTags,ApiParam } from '@nestjs/swagger';
import { classifyDmsError } from '@gestyx/api-dms';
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
    @ApiBadGatewayResponse({ description: 'No se pudo hablar con el DMS (connection, login o timeout)' })
    async sync(): Promise<WarehouseSyncResult> {
        try {
            return await this.syncService.sync('manual');
        } catch (error) {
            const kind = classifyDmsError(error);
            if (kind === 'unknown') {
                throw error;
            }
            // Solo se devuelve la causa: el mensaje original puede incluir nombres de servidor o usuario.
            throw new BadGatewayException({ message: 'No se pudo sincronizar con el DMS', kind });
        }
    }
}