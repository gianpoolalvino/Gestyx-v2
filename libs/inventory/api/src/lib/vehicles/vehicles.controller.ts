import { Body, Controller, DefaultValuePipe, Get, Param, ParseIntPipe, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Vehicle, VehicleEvent } from '@gestyx/contracts-inventory';
import { AssignBoxDto } from './dto/assign-box.dto';
import { VehiclesService } from './vehicles.service';

const MAX_LIMIT = 500;

@ApiTags('vehicles')
@Controller('vehicles')
export class VehiclesController {
    constructor(private readonly vehiclesService: VehiclesService) {}

    @Get()
    @ApiQuery({ name: 'warehouseId', required: false, description: 'Id de la bodega en Gestyx (UUID)', type: String })
    @ApiQuery({ name: 'locationId', required: false, description: 'Id de la ubicación en Gestyx (UUID)', type: String })
    @ApiQuery({ name: 'search', required: false, description: 'Texto dentro del VIN, la placa o el número de motor', type: String })
    @ApiQuery({ name: 'limit', required: false, description: `Máximo de resultados (por defecto 100, tope ${MAX_LIMIT})`, type: Number })
    async findAll(
        @Query('warehouseId', new ParseUUIDPipe({ optional: true })) warehouseId?: string,
        @Query('locationId', new ParseUUIDPipe({ optional: true })) locationId?: string,
        @Query('search') search?: string,
        @Query('limit', new DefaultValuePipe(100), ParseIntPipe) limit = 100,
    ): Promise<Vehicle[]> {
        return this.vehiclesService.findAll({
            warehouseId,
            locationId,
            search: search?.trim() || undefined,
            limit: Math.min(Math.max(limit, 1), MAX_LIMIT),
        });
    }

    @Get(':id')
    @ApiParam({ name: 'id', description: 'Id del vehículo en Gestyx (UUID)', format: 'uuid' })
    async findOne(@Param('id', new ParseUUIDPipe()) id: string): Promise<Vehicle> {
        return this.vehiclesService.findOne(id);
    }

    @Patch(':id/box')
    @ApiParam({ name: 'id', description: 'Id del vehículo en Gestyx (UUID)', format: 'uuid' })
    async assignBox(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: AssignBoxDto): Promise<Vehicle> {
        return this.vehiclesService.assignBox(id, dto.boxId, dto.actorEmail ?? null);
    }

    @Get(':id/events')
    @ApiParam({ name: 'id', description: 'Id del vehículo en Gestyx (UUID)', format: 'uuid' })
    @ApiOperation({ summary: 'Diario (trazabilidad) del vehículo, del más reciente al más antiguo' })
    async findEvents(@Param('id', new ParseUUIDPipe()) id: string): Promise<VehicleEvent[]> {
        return this.vehiclesService.findEvents(id);
    }
}
