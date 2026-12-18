import { Controller, Post } from '@nestjs/common';
import { ApiBadGatewayResponse, ApiTags } from '@nestjs/swagger';
import type { ArrivalSyncResult } from '@gestyx/contracts-inventory';
import { SyncArrivalsUseCase } from '../../arrivals/application/sync-arrivals.use-case';
import { toSyncHttpError } from '../dms-http-error';

/** Endpoint para disparar a mano la copia de los vehículos del DMS al buzón de entrada. Comparte la ruta `/arrivals` con el controlador de lectura. */
@ApiTags('arrivals')
@Controller('arrivals')
export class ArrivalSyncController {
    constructor(private readonly syncArrivals: SyncArrivalsUseCase) {}

    @Post('sync')
    @ApiBadGatewayResponse({ description: 'No se pudo hablar con el DMS (connection, login o timeout)' })
    async sync(): Promise<ArrivalSyncResult> {
        try {
            return await this.syncArrivals.sync('manual');
        } catch (error) {
            throw toSyncHttpError(error);
        }
    }
}
