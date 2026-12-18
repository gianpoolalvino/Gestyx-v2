import { BadRequestException, Body, Controller, DefaultValuePipe, Get, HttpCode, NotFoundException, Param, Patch, ParseIntPipe, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { CompleteReceptionsResult, ReceptionDetail, ReceptionListItem, ReceptionStatus, ReceptionSummary } from '@gestyx/contracts-inventory';
import { CompleteReceptionsUseCase } from '../application/complete-receptions.use-case';
import { ReceptionError } from '../application/reception-error';
import { UpdateReceptionUseCase } from '../application/update-reception.use-case';
import { ListReceptionsUseCase } from '../application/list-receptions.use-case';
import { CompleteReceptionsDto } from './dto/complete-receptions.dto';
import { UpdateReceptionDto } from './dto/update-reception.dto';
import { toReceptionHttpError } from './reception-http-error';

const STATUSES: readonly ReceptionStatus[] = ['in_progress', 'completed'];
const MAX_LIMIT = 500;

/** Una fecha ISO de la consulta; si no es válida, 400. */
function parseDate(name: string, raw: string | undefined): Date | undefined {
    if (raw === undefined || raw === '') {
        return undefined;
    }
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) {
        throw new BadRequestException(`${name} debe ser una fecha ISO válida`);
    }
    return date;
}

/** Consulta y cierre de las tandas de recepciones. Recibir un vehículo está en `/arrivals/:id/reception`. */
@ApiTags('receptions')
@Controller('receptions')
export class ReceptionsController {
    constructor(
        private readonly listReceptions: ListReceptionsUseCase,
        private readonly completeReceptions: CompleteReceptionsUseCase,
        private readonly updateReception: UpdateReceptionUseCase,
    ) {}

    @Get()
    @ApiQuery({ name: 'status', required: false, enum: [...STATUSES, 'all'], description: 'Por defecto in_progress: las que siguen «en registro». `all` = todas' })
    @ApiQuery({ name: 'from', required: false, description: 'Recibidas desde esta fecha ISO (incluida)' })
    @ApiQuery({ name: 'to', required: false, description: 'Recibidas hasta esta fecha ISO (excluida)' })
    @ApiQuery({ name: 'limit', required: false, description: `Máximo de resultados (por defecto 100, tope ${MAX_LIMIT})`, type: Number })
    async findAll(
        @Query('status', new DefaultValuePipe('in_progress')) status: string,
        @Query('limit', new DefaultValuePipe(100), ParseIntPipe) limit = 100,
        @Query('from') from?: string,
        @Query('to') to?: string,
    ): Promise<ReceptionListItem[]> {
        if (status !== 'all' && !(STATUSES as readonly string[]).includes(status)) {
            throw new BadRequestException(`status debe ser uno de: ${STATUSES.join(', ')} o all`);
        }
        return this.listReceptions.execute({
            status: status === 'all' ? undefined : (status as ReceptionStatus),
            from: parseDate('from', from),
            to: parseDate('to', to),
            limit: Math.min(Math.max(limit, 1), MAX_LIMIT),
        });
    }

    @Get('summary')
    @ApiQuery({ name: 'since', required: true, description: 'Inicio del día de quien consulta (fecha ISO); cuenta lo recibido desde ahí' })
    async summary(@Query('since') since?: string): Promise<ReceptionSummary> {
        const date = parseDate('since', since);
        if (!date) {
            throw new BadRequestException('since es obligatorio');
        }
        return this.listReceptions.summary(date);
    }

    /** Va después de `summary`: rutas fijas primero. */
    @Get(':id')
    @ApiResponse({ status: 200, description: 'La recepción con su vehículo, checklist, guía y diario' })
    @ApiResponse({ status: 404, description: 'No existe esa recepción' })
    async findOne(@Param('id', new ParseUUIDPipe()) id: string): Promise<ReceptionDetail> {
        const detail = await this.listReceptions.detail(id);
        if (!detail) {
            throw new NotFoundException('No existe esa recepción');
        }
        return detail;
    }

    @Patch(':id')
    @ApiResponse({ status: 200, description: 'Corregida: devuelve la recepción con sus datos al día. Si nada cambia de verdad, no escribe nada' })
    @ApiResponse({ status: 400, description: 'No se indicó qué corregir, o el checklist no es válido' })
    @ApiResponse({ status: 404, description: 'No existe esa recepción' })
    async update(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateReceptionDto): Promise<ReceptionDetail> {
        try {
            return await this.updateReception.execute({ receptionId: id, ...dto });
        } catch (error) {
            if (error instanceof ReceptionError && error.code === 'reception_not_found') {
                throw new NotFoundException('No existe esa recepción'); // en singular: aquí es una sola
            }
            throw toReceptionHttpError(error);
        }
    }

    @Post('complete')
    @HttpCode(200)
    @ApiResponse({ status: 200, description: 'Tanda cerrada: sus vehículos ya se muestran' })
    @ApiResponse({ status: 400, description: 'No se indicó ninguna recepción' })
    @ApiResponse({ status: 404, description: 'Alguna recepción no existe' })
    @ApiResponse({ status: 409, description: 'Alguna recepción ya estaba cerrada' })
    async complete(@Body() dto: CompleteReceptionsDto): Promise<CompleteReceptionsResult> {
        try {
            return await this.completeReceptions.execute(dto);
        } catch (error) {
            throw toReceptionHttpError(error);
        }
    }
}
