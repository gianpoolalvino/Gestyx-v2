import { Controller, Post } from '@nestjs/common';
import { ApiBadGatewayResponse, ApiTags } from '@nestjs/swagger';
import type { WarehouseSyncResult } from '@gestyx/contracts-inventory';
import { toSyncHttpError } from '../dms-http-error';
import { WarehouseSyncService } from './warehouse-sync.service';

/** Endpoint para disparar a mano la sincronización con el DMS. Comparte la ruta `/warehouses` con el controlador de lectura. */
@ApiTags('warehouses')
@Controller('warehouses')
export class WarehouseSyncController {
    constructor(private readonly syncService: WarehouseSyncService) {}

    @Post('sync')
    @ApiBadGatewayResponse({ description: 'No se pudo hablar con el DMS (connection, login o timeout)' })
    async sync(): Promise<WarehouseSyncResult> {
        try {
            return await this.syncService.sync('manual');
        } catch (error) {
            throw toSyncHttpError(error);
        }
    }
}
