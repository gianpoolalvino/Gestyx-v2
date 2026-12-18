import type { ReceptionSummary } from '@gestyx/contracts-inventory';
import { ListReceptionsUseCase } from './list-receptions.use-case';
import { ReceptionBatchRepository, ReceptionFilter } from './reception-batch.repository';

function setup() {
    const seen: { filter?: ReceptionFilter; since?: Date; detailId?: string } = {};
    const summary: ReceptionSummary = { receivedSince: 3, inProgress: 1, pendingArrivals: 7, needsReview: 2 };
    const repository: ReceptionBatchRepository = {
        list: async (filter) => {
            seen.filter = filter;
            return [];
        },
        findDetail: async (id) => {
            seen.detailId = id;
            return null;
        },
        summary: async (since) => {
            seen.since = since;
            return summary;
        },
        transaction: async () => {
            throw new Error('no se usa aquí');
        },
    };
    return { useCase: new ListReceptionsUseCase(repository), seen, summary };
}

describe('ListReceptionsUseCase', () => {
    it('pasa el filtro tal cual al repositorio (estado, fechas y límite)', async () => {
        const { useCase, seen } = setup();
        const from = new Date('2026-12-18T05:00:00Z');
        const to = new Date('2026-12-19T05:00:00Z');
        await useCase.execute({ status: 'completed', from, to, limit: 50 });
        expect(seen.filter).toEqual({ status: 'completed', from, to, limit: 50 });
    });

    it('el detalle pide la recepción por su id y devuelve null si no existe', async () => {
        const { useCase, seen } = setup();
        await expect(useCase.detail('abc')).resolves.toBeNull();
        expect(seen.detailId).toBe('abc');
    });

    it('sin estado pide todas', async () => {
        const { useCase, seen } = setup();
        await useCase.execute({ limit: 10 });
        expect(seen.filter?.status).toBeUndefined();
    });

    it('el resumen usa el inicio del día que manda quien consulta', async () => {
        const { useCase, seen, summary } = setup();
        const since = new Date('2026-12-18T05:00:00Z');
        await expect(useCase.summary(since)).resolves.toEqual(summary);
        expect(seen.since).toBe(since);
    });
});
