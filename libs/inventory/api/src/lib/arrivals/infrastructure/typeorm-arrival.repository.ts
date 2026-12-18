import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type { Arrival } from '@gestyx/contracts-inventory';
import { ArrivalFilter, ArrivalRepository } from '../application/arrival.repository';
import { ArrivalChange, ExistingArrival } from '../domain/arrival-plan';
import { RECEIVABLE_STATUSES } from '../domain/arrival-status';
import { toArrival } from './arrival.mapper';
import { DmsVehicleArrivalEntity } from './dms-vehicle-arrival.entity';

/** Cuántos vehículos se consultan o guardan por lote (evita miles de consultas sueltas). */
const CHUNK = 200;

const chunks = <T>(items: T[]): T[][] => {
    const result: T[][] = [];
    for (let i = 0; i < items.length; i += CHUNK) {
        result.push(items.slice(i, i + CHUNK));
    }
    return result;
};

@Injectable()
export class TypeOrmArrivalRepository implements ArrivalRepository {
    constructor(
        @InjectRepository(DmsVehicleArrivalEntity)
        private readonly repository: Repository<DmsVehicleArrivalEntity>,
    ) {}

    async findByVins(vins: string[]): Promise<Map<string, ExistingArrival>> {
        const found = new Map<string, ExistingArrival>();
        for (const batch of chunks(vins)) {
            const rows = await this.repository.find({
                select: { id: true, vin: true, status: true, payloadHash: true },
                where: { vin: In(batch) },
            });
            for (const row of rows) {
                found.set(row.vin, { id: row.id, status: row.status, payloadHash: row.payloadHash });
            }
        }
        return found;
    }

    async save(changes: ArrivalChange[], seenAt: Date): Promise<void> {
        await this.repository.manager.transaction(async (manager) => {
            const repo = manager.getRepository(DmsVehicleArrivalEntity);

            const creates = changes.flatMap((c) =>
                c.kind === 'create'
                    ? [repo.create({ ...c.data, payloadHash: c.payloadHash, status: c.status, reviewReason: c.reviewReason, lastSeenAt: seenAt })]
                    : [],
            );
            for (const batch of chunks(creates)) {
                await repo.insert(batch);
            }

            for (const change of changes) {
                if (change.kind === 'update') {
                    await repo.update(change.id, { ...change.data, payloadHash: change.payloadHash, lastSeenAt: seenAt });
                }
            }

            // Solo se anota que se vio: `updated_at` no se toca, para que siga significando «cambiaron los datos».
            const seenIds = changes.flatMap((c) => (c.kind === 'seen' ? [c.id] : []));
            for (const batch of chunks(seenIds)) {
                await repo.update({ id: In(batch) }, { lastSeenAt: seenAt, updatedAt: () => '"updated_at"' });
            }
        });
    }

    async list(filter: ArrivalFilter): Promise<Arrival[]> {
        // Los más recientes primero; el VIN desempata para que el orden sea siempre el mismo.
        const query = this.repository
            .createQueryBuilder('a')
            .where(filter.status === 'receivable' ? 'a.status IN (:...statuses)' : 'a.status = :status', filter.status === 'receivable' ? { statuses: [...RECEIVABLE_STATUSES] } : { status: filter.status })
            .orderBy('a.created_at', 'DESC')
            .addOrderBy('a.vin', 'ASC')
            .take(filter.limit);
        if (filter.search) {
            query.andWhere('(a.vin ILIKE :q OR a.plate ILIKE :q OR a.engine_number ILIKE :q)', { q: `%${filter.search}%` });
        }
        return (await query.getMany()).map(toArrival);
    }
}
