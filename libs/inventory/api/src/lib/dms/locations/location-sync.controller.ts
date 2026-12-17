import { Controller, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBadGatewayResponse, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { LocationSyncResult } from '@gestyx/contracts-inventory';
import { toSyncHttpError } from '../dms-http-error';
import { LocationSyncService } from './location-sync.service';

/** Endpoint para disparar a mano la sincronización con el DMS. Comparte la ruta `/locations` con el controlador de lectura. */
@ApiTags('locations')
@Controller('locations')
export class LocationSyncController {
    constructor(private readonly syncService: LocationSyncService) {}

    @Post('sync')
    @ApiQuery({
        name: 'warehouseId',
        required: false,
        description: 'Si se indica, sincroniza solo las ubicaciones de esa bodega (id de Gestyx, UUID)',
        type: String,
    })
    @ApiBadGatewayResponse({ description: 'No se pudo hablar con el DMS (connection, login o timeout)' })
    async sync(
        @Query('warehouseId', new ParseUUIDPipe({ optional: true })) warehouseId?: string,
    ): Promise<LocationSyncResult> {
        try {
            return warehouseId
                ? await this.syncService.syncWarehouse('manual', warehouseId)
                : await this.syncService.sync('manual');
        } catch (error) {
            throw toSyncHttpError(error);
        }
    }
}
