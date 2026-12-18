import { BadRequestException, Body, Controller, DefaultValuePipe, Get, HttpCode, Param, ParseIntPipe, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { TransferStatus, VehicleTransfer } from '@gestyx/contracts-inventory';
import { ListTransfersUseCase } from '../application/list-transfers.use-case';
import { ReceiveTransferUseCase } from '../application/receive-transfer.use-case';
import { SendTransferUseCase } from '../application/send-transfer.use-case';
import { ReceiveTransferDto } from './dto/receive-transfer.dto';
import { SendTransferDto } from './dto/send-transfer.dto';
import { toTransferHttpError } from './transfer-http-error';

const STATUSES: readonly TransferStatus[] = ['in_transit', 'received', 'superseded'];
const MAX_LIMIT = 500;

/** Traslados de vehículos entre ubicaciones de la misma bodega: enviar, recibir y consultar. */
@ApiTags('transfers')
@Controller('transfers')
export class TransfersController {
    constructor(
        private readonly sendTransfer: SendTransferUseCase,
        private readonly receiveTransfer: ReceiveTransferUseCase,
        private readonly listTransfers: ListTransfersUseCase,
    ) {}

    @Get()
    @ApiQuery({ name: 'status', required: false, enum: [...STATUSES, 'all'], description: 'Por defecto in_transit: los que faltan por confirmar. `all` = todos' })
    @ApiQuery({ name: 'toLocationId', required: false, type: String, description: 'Solo los que van a esa ubicación' })
    @ApiQuery({ name: 'fromLocationId', required: false, type: String, description: 'Solo los que salieron de esa ubicación' })
    @ApiQuery({ name: 'locationId', required: false, type: String, description: 'Los que salieron de esa ubicación o van a ella' })
    @ApiQuery({ name: 'vehicleId', required: false, type: String })
    @ApiQuery({ name: 'search', required: false, type: String, description: 'Texto dentro del VIN' })
    @ApiQuery({ name: 'limit', required: false, type: Number, description: `Máximo de resultados (por defecto 100, tope ${MAX_LIMIT})` })
    async findAll(
        @Query('status') status?: string,
        @Query('toLocationId', new ParseUUIDPipe({ optional: true })) toLocationId?: string,
        @Query('fromLocationId', new ParseUUIDPipe({ optional: true })) fromLocationId?: string,
        @Query('locationId', new ParseUUIDPipe({ optional: true })) locationId?: string,
        @Query('vehicleId', new ParseUUIDPipe({ optional: true })) vehicleId?: string,
        @Query('search') search?: string,
        @Query('limit', new DefaultValuePipe(100), ParseIntPipe) limit = 100,
    ): Promise<VehicleTransfer[]> {
        const wanted = status ?? 'in_transit';
        if (wanted !== 'all' && !(STATUSES as readonly string[]).includes(wanted)) {
            throw new BadRequestException(`status debe ser uno de: ${[...STATUSES, 'all'].join(', ')}`);
        }
        return this.listTransfers.list({
            status: wanted === 'all' ? undefined : (wanted as TransferStatus),
            toLocationId,
            fromLocationId,
            locationId,
            vehicleId,
            search: search?.trim() || undefined,
            limit: Math.min(Math.max(limit, 1), MAX_LIMIT),
        });
    }

    @Get(':id')
    @ApiResponse({ status: 404, description: 'No existe ese traslado' })
    async findOne(@Param('id', new ParseUUIDPipe()) id: string): Promise<VehicleTransfer> {
        try {
            return await this.listTransfers.detail(id);
        } catch (error) {
            throw toTransferHttpError(error);
        }
    }

    @Post()
    @HttpCode(201)
    @ApiResponse({ status: 201, description: 'Enviado: el vehículo ya queda en la ubicación destino, pendiente de que el destino confirme' })
    @ApiResponse({ status: 400, description: 'Misma ubicación, otra bodega o box que no es del destino' })
    @ApiResponse({ status: 404, description: 'No existe el vehículo, la ubicación o el box' })
    @ApiResponse({ status: 409, description: 'El vehículo está en un ingreso sin cerrar' })
    @ApiResponse({ status: 422, description: 'El vehículo no tiene ubicación en Gestyx' })
    async send(@Body() dto: SendTransferDto): Promise<VehicleTransfer> {
        try {
            return await this.sendTransfer.execute(dto);
        } catch (error) {
            throw toTransferHttpError(error);
        }
    }

    @Post(':id/receive')
    @HttpCode(200)
    @ApiResponse({ status: 200, description: 'Recibido: el traslado queda confirmado' })
    @ApiResponse({ status: 404, description: 'No existe ese traslado' })
    @ApiResponse({ status: 409, description: 'El traslado ya no está pendiente' })
    async receive(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: ReceiveTransferDto): Promise<VehicleTransfer> {
        try {
            return await this.receiveTransfer.execute({ transferId: id, ...dto });
        } catch (error) {
            throw toTransferHttpError(error);
        }
    }
}
