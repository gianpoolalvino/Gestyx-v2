import { BadRequestException, Body, Controller, DefaultValuePipe, Get, HttpCode, Param, ParseIntPipe, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import type { RequestStatus, VehicleRequest, VehicleRequestDetail } from '@gestyx/contracts-inventory';
import { ChangeRequestStatusDto } from './dto/change-request-status.dto';
import { CreateVehicleRequestDto } from './dto/create-vehicle-request.dto';
import { VehicleRequestsService } from './vehicle-requests.service';

const STATUSES: readonly RequestStatus[] = ['sent', 'received', 'processing', 'dispatched', 'delivered', 'rejected'];
const MAX_LIMIT = 500;

/** Solicitudes de vehículos: crear, consultar y avanzar los vehículos por sus estados. */
@ApiTags('vehicle-requests')
@Controller('vehicle-requests')
export class VehicleRequestsController {
    constructor(private readonly service: VehicleRequestsService) {}

    @Get()
    @ApiQuery({ name: 'status', required: false, enum: [...STATUSES, 'open', 'all'], description: 'Por defecto `open`: las que siguen en curso. `all` = todas' })
    @ApiQuery({ name: 'requestTypeId', required: false, type: String })
    @ApiQuery({ name: 'destinationLocationId', required: false, type: String })
    @ApiQuery({ name: 'vehicleId', required: false, type: String })
    @ApiQuery({ name: 'search', required: false, type: String, description: 'Número de la solicitud o texto dentro del VIN' })
    @ApiQuery({ name: 'limit', required: false, type: Number, description: `Por defecto 100, tope ${MAX_LIMIT}` })
    async findAll(
        @Query('status') status?: string,
        @Query('requestTypeId', new ParseUUIDPipe({ optional: true })) requestTypeId?: string,
        @Query('destinationLocationId', new ParseUUIDPipe({ optional: true })) destinationLocationId?: string,
        @Query('vehicleId', new ParseUUIDPipe({ optional: true })) vehicleId?: string,
        @Query('search') search?: string,
        @Query('limit', new DefaultValuePipe(100), ParseIntPipe) limit = 100,
    ): Promise<VehicleRequest[]> {
        const wanted = status ?? 'open';
        if (wanted !== 'open' && wanted !== 'all' && !(STATUSES as readonly string[]).includes(wanted)) {
            throw new BadRequestException(`status debe ser uno de: ${[...STATUSES, 'open', 'all'].join(', ')}`);
        }
        return this.service.findAll({ status: wanted as RequestStatus | 'open' | 'all', requestTypeId, destinationLocationId, vehicleId, search: search?.trim() || undefined, limit: Math.min(Math.max(limit, 1), MAX_LIMIT) });
    }

    @Get(':id')
    async findOne(@Param('id', new ParseUUIDPipe()) id: string): Promise<VehicleRequestDetail> {
        return this.service.findOne(id);
    }

    @Post()
    async create(@Body() dto: CreateVehicleRequestDto): Promise<VehicleRequestDetail> {
        return this.service.create(dto);
    }

    /** Pasa vehículos de la solicitud al estado siguiente (o los rechaza, con motivo). */
    @Post(':id/status')
    @HttpCode(200)
    async changeStatus(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: ChangeRequestStatusDto): Promise<VehicleRequestDetail> {
        return this.service.changeStatus(id, dto);
    }
}
