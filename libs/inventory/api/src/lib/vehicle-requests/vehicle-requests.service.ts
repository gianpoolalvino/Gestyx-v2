import { BadRequestException, ConflictException, HttpException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, QueryFailedError } from 'typeorm';
import type { RequestStatus, VehicleRequest, VehicleRequestDetail } from '@gestyx/contracts-inventory';
import { VehicleReceptionEntity } from '../arrivals/infrastructure/vehicle-reception.entity';
import { LocationEntity } from '../locations/location.entity';
import { RequestTypeEntity } from '../request-types/request-type.entity';
import { VehicleEntity } from '../vehicles/vehicle.entity';
import { ChangeRequestStatusDto } from './dto/change-request-status.dto';
import { CreateVehicleRequestDto } from './dto/create-vehicle-request.dto';
import { toVehicleRequest, toVehicleRequestDetail } from './request.mapper';
import { VehicleProblem, checkVehicleForRequest, planStatusChange, requestStatusOf, StatusChangeProblem } from './request-rules';
import { VehicleRequestEventEntity } from './vehicle-request-event.entity';
import { VehicleRequestItemEntity } from './vehicle-request-item.entity';
import { VehicleRequestEntity } from './vehicle-request.entity';

/** La «fecha de hoy» para validar la fecha requerida: la de la zona horaria del país de esta instalación (Colombia). */
const TIME_ZONE = 'America/Bogota';
const PG_UNIQUE_VIOLATION = '23505';
const RELATIONS = { type: true, destinationLocation: { warehouse: true }, items: { vehicle: true } } as const;

export interface RequestFilter {
    /** `open` (por defecto): las que siguen en curso. `all`: todas. O un estado concreto. */
    status?: RequestStatus | 'open' | 'all';
    requestTypeId?: string;
    destinationLocationId?: string;
    vehicleId?: string;
    /** Número de la solicitud, o texto dentro del VIN de alguno de sus vehículos. */
    search?: string;
    limit: number;
}

const VEHICLE_PROBLEMS: Record<VehicleProblem, string> = {
    reception_open: 'su ingreso todavía no está cerrado',
    already_at_destination: 'ya está en esa ubicación',
    already_requested: 'ya está en otra solicitud abierta',
};

const CHANGE_PROBLEMS: Record<StatusChangeProblem, { status: number; message: string }> = {
    reject_reason_required: { status: 400, message: 'Para rechazar hay que indicar el motivo' },
    item_not_in_request: { status: 400, message: 'Alguno de esos vehículos no pertenece a esta solicitud' },
    cannot_move: { status: 409, message: 'Alguno de esos vehículos no puede pasar a ese estado desde el que tiene ahora' },
    nothing_to_change: { status: 409, message: 'Ningún vehículo de la solicitud puede pasar a ese estado' },
};

@Injectable()
export class VehicleRequestsService {
    constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

    async findAll(filter: RequestFilter): Promise<VehicleRequest[]> {
        const query = this.dataSource
            .getRepository(VehicleRequestEntity)
            .createQueryBuilder('r')
            .select(['r.id', 'r.createdAt'])
            .distinct(true)
            .leftJoin('r.items', 'i')
            .leftJoin('i.vehicle', 'v');
        const status = filter.status ?? 'open';
        if (status === 'open') {
            query.andWhere(`r.status NOT IN ('delivered', 'rejected')`);
        } else if (status !== 'all') {
            query.andWhere('r.status = :status', { status });
        }
        if (filter.requestTypeId) query.andWhere('r.requestTypeId = :typeId', { typeId: filter.requestTypeId });
        if (filter.destinationLocationId) query.andWhere('r.destinationLocationId = :locationId', { locationId: filter.destinationLocationId });
        if (filter.vehicleId) query.andWhere('i.vehicleId = :vehicleId', { vehicleId: filter.vehicleId });
        if (filter.search) {
            const text = filter.search.trim();
            const escaped = text.replace(/[%_\\]/g, '\\$&');
            // Un número entero se busca como número de solicitud; cualquier texto, dentro del VIN.
            query.andWhere(/^\d{1,9}$/.test(text) ? '(r.number = :number OR v.vin ILIKE :vin)' : 'v.vin ILIKE :vin', { number: Number(text), vin: `%${escaped}%` });
        }
        const ids = (await query.orderBy('r.createdAt', 'DESC').limit(filter.limit).getRawMany<{ r_id: string }>()).map((row) => row.r_id);
        if (ids.length === 0) {
            return [];
        }
        const rows = await this.dataSource.getRepository(VehicleRequestEntity).find({ where: { id: In(ids) }, relations: RELATIONS });
        const now = new Date();
        return ids
            .map((id) => rows.find((row) => row.id === id))
            .filter((row): row is VehicleRequestEntity => !!row)
            .map((row) => toVehicleRequest(row, now));
    }

    async findOne(id: string): Promise<VehicleRequestDetail> {
        return this.detail(this.dataSource.manager, id);
    }

    async create(dto: CreateVehicleRequestDto): Promise<VehicleRequestDetail> {
        if (dto.requiredDate < todayInCountry() || Number.isNaN(Date.parse(dto.requiredDate))) {
            throw new BadRequestException('La fecha en que se necesitan los vehículos no puede ser anterior a hoy');
        }
        try {
            return await this.dataSource.transaction(async (manager) => {
                const type = await manager.findOneBy(RequestTypeEntity, { id: dto.requestTypeId });
                if (!type) throw new NotFoundException('El tipo de solicitud no existe');
                if (!type.isActive) throw new BadRequestException('Ese tipo de solicitud ya no está disponible');
                const location = await manager.findOneBy(LocationEntity, { id: dto.destinationLocationId });
                if (!location) throw new NotFoundException('La ubicación de destino no existe');
                if (!location.isActive) throw new BadRequestException('La ubicación de destino no está activa');

                await this.assertVehiclesAvailable(manager, dto.vehicleIds, dto.destinationLocationId);

                const request = await manager.save(
                    manager.create(VehicleRequestEntity, {
                        requestTypeId: type.id,
                        destinationLocationId: location.id,
                        requiredDate: dto.requiredDate,
                        comment: dto.comment?.trim() || null,
                        status: 'sent',
                        requestedByEmail: dto.requestedByEmail ?? null,
                    }),
                );
                const now = new Date();
                await manager.save(
                    dto.vehicleIds.map((vehicleId) => manager.create(VehicleRequestItemEntity, { requestId: request.id, vehicleId, status: 'sent', rejectReason: null, statusChangedAt: now })),
                );
                await manager.save(
                    manager.create(VehicleRequestEventEntity, { requestId: request.id, itemId: null, type: 'created', toStatus: 'sent', actorEmail: dto.requestedByEmail ?? null, notes: dto.comment?.trim() || null, occurredAt: now }),
                );
                return this.detail(manager, request.id);
            });
        } catch (error) {
            // Otra persona pidió el mismo vehículo justo a la vez: el índice único lo detiene.
            if (error instanceof QueryFailedError && (error.driverError as { code?: string })?.code === PG_UNIQUE_VIOLATION) {
                throw new ConflictException('Alguno de esos vehículos acaba de entrar en otra solicitud: revisa y vuelve a intentar');
            }
            throw error;
        }
    }

    async changeStatus(id: string, dto: ChangeRequestStatusDto): Promise<VehicleRequestDetail> {
        return this.dataSource.transaction(async (manager) => {
            // Se bloquea la solicitud: dos cambios a la vez sobre la misma se hacen uno tras otro.
            const request = await manager.getRepository(VehicleRequestEntity).createQueryBuilder('r').setLock('pessimistic_write').where('r.id = :id', { id }).getOne();
            if (!request) throw new NotFoundException('La solicitud no existe');
            const items = await manager.find(VehicleRequestItemEntity, { where: { requestId: id } });
            const notes = dto.notes?.trim() || null;
            const plan = planStatusChange(items, dto.to, dto.itemIds, notes);
            if (plan.ok === false) {
                const { status, message } = CHANGE_PROBLEMS[plan.problem];
                throw new HttpException({ statusCode: status, message, code: plan.problem }, status);
            }
            const now = new Date();
            for (const item of items.filter((candidate) => plan.itemIds.includes(candidate.id))) {
                item.status = dto.to;
                item.statusChangedAt = now;
                item.rejectReason = dto.to === 'rejected' ? notes : null;
                await manager.save(item);
                await manager.save(
                    manager.create(VehicleRequestEventEntity, { requestId: id, itemId: item.id, type: 'status_changed', toStatus: dto.to, actorEmail: dto.actorEmail ?? null, notes, occurredAt: now }),
                );
            }
            request.status = requestStatusOf(items);
            await manager.save(request);
            return this.detail(manager, id);
        });
    }

    /** Todos los vehículos existen y se pueden pedir; si no, dice cuáles y por qué (por su VIN). */
    private async assertVehiclesAvailable(manager: EntityManager, vehicleIds: string[], destinationLocationId: string): Promise<void> {
        const vehicles = await manager.find(VehicleEntity, { where: { id: In(vehicleIds) } });
        if (vehicles.length !== vehicleIds.length) {
            throw new NotFoundException('Alguno de los vehículos no existe');
        }
        const openReceptions = new Set((await manager.find(VehicleReceptionEntity, { where: { vehicleId: In(vehicleIds), status: 'in_progress' } })).map((reception) => reception.vehicleId));
        const openItems = await manager
            .getRepository(VehicleRequestItemEntity)
            .createQueryBuilder('i')
            .innerJoinAndSelect('i.request', 'r')
            .where('i.vehicleId IN (:...ids)', { ids: vehicleIds })
            .andWhere(`i.status NOT IN ('delivered', 'rejected')`)
            .getMany();
        const openNumber = new Map(openItems.map((item) => [item.vehicleId, item.request?.number ?? 0]));
        const problems = vehicles
            .map((vehicle) => ({
                vin: vehicle.vin,
                problem: checkVehicleForRequest({ locationId: vehicle.locationId, hasOpenReception: openReceptions.has(vehicle.id), openRequestNumber: openNumber.get(vehicle.id) ?? null }, destinationLocationId),
            }))
            .filter((entry): entry is { vin: string; problem: VehicleProblem } => entry.problem !== null);
        if (problems.length > 0) {
            const message = `No se puede pedir: ${problems.map((entry) => `${entry.vin} (${VEHICLE_PROBLEMS[entry.problem]})`).join('; ')}`;
            throw new HttpException({ statusCode: 409, message, code: 'vehicles_not_requestable', problems }, 409);
        }
    }

    private async detail(manager: EntityManager, id: string): Promise<VehicleRequestDetail> {
        const request = await manager.findOne(VehicleRequestEntity, { where: { id }, relations: RELATIONS });
        if (!request) throw new NotFoundException('La solicitud no existe');
        const events = await manager.find(VehicleRequestEventEntity, { where: { requestId: id }, order: { occurredAt: 'ASC', createdAt: 'ASC' } });
        return toVehicleRequestDetail(request, events);
    }
}

/** AAAA-MM-DD de hoy en la zona horaria del país. */
function todayInCountry(now: Date = new Date()): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

