import { BadRequestException, Controller, DefaultValuePipe, Get, ParseIntPipe, Query } from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Arrival } from '@gestyx/contracts-inventory';
import { ListArrivalsUseCase } from '../application/list-arrivals.use-case';
import { ARRIVAL_STATUSES, ArrivalStatus } from '../domain/arrival-status';

const MAX_LIMIT = 500;

/** Lectura del buzón de entrada. La ruta `/arrivals/sync` (copiar desde el DMS) está en otro controlador. */
@ApiTags('arrivals')
@Controller('arrivals')
export class ArrivalsController {
    constructor(private readonly listArrivals: ListArrivalsUseCase) {}

    @Get()
    @ApiQuery({ name: 'status', required: false, enum: [...ARRIVAL_STATUSES, 'receivable'], description: 'Bandeja a mostrar (por defecto pending). `receivable` = los que se pueden recibir: pending y needs_review juntos' })
    @ApiQuery({ name: 'search', required: false, description: 'Texto dentro del VIN, la placa o el número de motor', type: String })
    @ApiQuery({ name: 'limit', required: false, description: `Máximo de resultados (por defecto 100, tope ${MAX_LIMIT})`, type: Number })
    async findAll(
        @Query('status', new DefaultValuePipe('pending')) status: string,
        @Query('search') search?: string,
        @Query('limit', new DefaultValuePipe(100), ParseIntPipe) limit = 100,
    ): Promise<Arrival[]> {
        const allowed: readonly string[] = [...ARRIVAL_STATUSES, 'receivable'];
        if (!allowed.includes(status)) {
            throw new BadRequestException(`status debe ser uno de: ${allowed.join(', ')}`);
        }
        return this.listArrivals.execute({
            status: status as ArrivalStatus | 'receivable',
            search: search?.trim() || undefined,
            limit: Math.min(Math.max(limit, 1), MAX_LIMIT),
        });
    }
}
