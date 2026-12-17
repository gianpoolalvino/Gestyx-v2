import { Controller, Get, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Location } from '@gestyx/contracts-inventory';
import { LocationsService } from './locations.service';

@ApiTags('locations')
@Controller('locations')
export class LocationsController {
    constructor(private readonly locationsService: LocationsService) {}

    @Get()
    @ApiQuery({ name: 'warehouseId', required: false, description: 'Id de la bodega en Gestyx (UUID)', type: String })
    async findAll(
        @Query('warehouseId', new ParseUUIDPipe({ optional: true })) warehouseId?: string,
    ): Promise<Location[]> {
        return this.locationsService.findAll(warehouseId);
    }
}
