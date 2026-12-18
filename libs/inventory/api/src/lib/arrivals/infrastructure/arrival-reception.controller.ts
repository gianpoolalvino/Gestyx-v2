import { Body, Controller, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { VehicleReception } from '@gestyx/contracts-inventory';
import { RegisterVehicleReceptionUseCase } from '../application/register-vehicle-reception.use-case';
import { ReceiveArrivalDto } from './dto/receive-arrival.dto';
import { toReceptionHttpError } from './reception-http-error';

/** Recibir un vehículo del buzón. Comparte la ruta `/arrivals` con la lectura y con la sincronización. */
@ApiTags('arrivals')
@Controller('arrivals')
export class ArrivalReceptionController {
    constructor(private readonly registerReception: RegisterVehicleReceptionUseCase) {}

    @Post(':id/reception')
    @HttpCode(201)
    @ApiParam({ name: 'id', description: 'Id del arrival en Gestyx (UUID)', format: 'uuid' })
    @ApiResponse({ status: 201, description: 'Recibido: se creó el vehículo y su recepción' })
    @ApiResponse({ status: 400, description: 'La ubicación no es de la bodega del vehículo, o el box no es de la ubicación' })
    @ApiResponse({ status: 404, description: 'No existe el arrival, la ubicación o el box' })
    @ApiResponse({ status: 409, description: 'Ya se recibió, o no está pendiente' })
    @ApiResponse({ status: 422, description: 'Faltan datos del DMS para recibirlo (marca, bodega) o Gestyx no tiene la bodega' })
    async receive(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: ReceiveArrivalDto): Promise<VehicleReception> {
        try {
            return await this.registerReception.execute({ arrivalId: id, ...dto });
        } catch (error) {
            throw toReceptionHttpError(error);
        }
    }
}
