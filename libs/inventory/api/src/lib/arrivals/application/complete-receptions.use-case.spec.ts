import type { ReceptionStatus } from '@gestyx/contracts-inventory';
import { CompleteReceptionsUseCase } from './complete-receptions.use-case';
import { ReceptionError } from './reception-error';
import { ReceptionBatchRepository, ReceptionBatchUnitOfWork } from './reception-batch.repository';

/** Una base de datos falsa en memoria. Si el trabajo falla, se deshace lo escrito (como una transacción). */
class FakeStore {
    receptions = new Map<string, { status: ReceptionStatus; deliveryNoteId: string | null; completedAt: Date | null }>();
    notes = new Map<string, string>(); // número → id
    calls: string[] = [];

    constructor(ids: string[] = ['r1', 'r2']) {
        ids.forEach((id) => this.receptions.set(id, { status: 'in_progress', deliveryNoteId: null, completedAt: null }));
    }

    /** La recepción con ese id; si no existe, la prueba falla con un mensaje claro. */
    get(id: string) {
        const reception = this.receptions.get(id);
        if (!reception) {
            throw new Error(`No hay recepción ${id}`);
        }
        return reception;
    }

    readonly repository: ReceptionBatchRepository = {
        list: async () => [],
        findDetail: async () => null,
        summary: async () => ({ receivedSince: 0, inProgress: 0, pendingArrivals: 0, needsReview: 0 }),
        transaction: async <T>(work: (uow: ReceptionBatchUnitOfWork) => Promise<T>): Promise<T> => {
            const before = new Map([...this.receptions].map(([id, r]) => [id, { ...r }]));
            try {
                return await work(this.uow);
            } catch (error) {
                this.receptions = before;
                throw error;
            }
        },
    };

    private readonly uow: ReceptionBatchUnitOfWork = {
        lockReceptions: async (ids) => {
            this.calls.push('lockReceptions');
            return ids.filter((id) => this.receptions.has(id)).map((id) => ({ id, status: this.get(id).status, vin: `VIN${id.toUpperCase()}` }));
        },
        findOrCreateDeliveryNote: async (number) => {
            this.calls.push('findOrCreateDeliveryNote');
            if (!this.notes.has(number)) {
                this.notes.set(number, `n${this.notes.size + 1}`);
            }
            return this.notes.get(number) ?? '';
        },
        lockReceptionForEdit: async () => {
            throw new Error('no se usa aquí');
        },
        updateReception: async () => {
            throw new Error('no se usa aquí');
        },
        updateVehicleMileage: async () => {
            throw new Error('no se usa aquí');
        },
        recordVehicleEvent: async () => {
            throw new Error('no se usa aquí');
        },
        completeReceptions: async (ids, deliveryNoteId, completedAt) => {
            this.calls.push('completeReceptions');
            // Igual que la base de verdad: sin guía nueva se conserva la que ya tenía.
            ids.forEach((id) => this.receptions.set(id, { status: 'completed', deliveryNoteId: deliveryNoteId ?? this.get(id).deliveryNoteId, completedAt }));
        },
    };
}

const setup = (ids?: string[]) => {
    const store = new FakeStore(ids);
    return { store, useCase: new CompleteReceptionsUseCase(store.repository) };
};

const rejectsWith = async (promise: Promise<unknown>, code: string) => {
    await expect(promise).rejects.toBeInstanceOf(ReceptionError);
    await expect(promise).rejects.toMatchObject({ code });
};

describe('CompleteReceptionsUseCase', () => {
    it('cierra la tanda y la vincula a la guía, con el número normalizado', async () => {
        const { store, useCase } = setup();
        const result = await useCase.execute({ receptionIds: ['r1', 'r2'], deliveryNoteNumber: ' t001 - 004582 ' });

        expect(result).toEqual({ deliveryNoteId: 'n1', receptionIds: ['r1', 'r2'] });
        expect([...store.notes.keys()]).toEqual(['T001-004582']);
        for (const id of ['r1', 'r2']) {
            expect(store.receptions.get(id)).toMatchObject({ status: 'completed', deliveryNoteId: 'n1' });
            expect(store.get(id).completedAt).toBeInstanceOf(Date);
        }
    });

    it('la guía es opcional: sin número cierra la tanda sin guía y no crea ninguna', async () => {
        const { store, useCase } = setup();
        const result = await useCase.execute({ receptionIds: ['r1'], deliveryNoteNumber: '   ' });

        expect(result.deliveryNoteId).toBeNull();
        expect(store.notes.size).toBe(0);
        expect(store.receptions.get('r1')).toMatchObject({ status: 'completed', deliveryNoteId: null });
        expect(store.get('r2').status).toBe('in_progress'); // la otra no se tocó
        expect(store.calls).not.toContain('findOrCreateDeliveryNote');
    });

    it('si la guía ya existe (mismo número escrito distinto), se reutiliza', async () => {
        const { store, useCase } = setup(['r1', 'r2']);
        await useCase.execute({ receptionIds: ['r1'], deliveryNoteNumber: 'T001-004582' });
        const second = await useCase.execute({ receptionIds: ['r2'], deliveryNoteNumber: 't001 -004582' });

        expect(store.notes.size).toBe(1);
        expect(second.deliveryNoteId).toBe('n1');
    });

    it('ignora ids repetidos', async () => {
        const { useCase } = setup();
        const result = await useCase.execute({ receptionIds: ['r1', 'r1', 'r2'] });
        expect(result.receptionIds).toEqual(['r1', 'r2']);
    });

    it('bloquea las recepciones ANTES de escribir nada', async () => {
        const { store, useCase } = setup();
        await useCase.execute({ receptionIds: ['r1'], deliveryNoteNumber: 'G1' });
        expect(store.calls).toEqual(['lockReceptions', 'findOrCreateDeliveryNote', 'completeReceptions']);
    });

    describe('VIN de la guía', () => {
        it('si la guía trae exactamente los VIN de la tanda (en cualquier orden), cierra', async () => {
            const { store, useCase } = setup();
            await useCase.execute({ receptionIds: ['r1', 'r2'], deliveryNoteNumber: 'G1', guideVins: ['vin r2', 'VINR1'] });
            expect(store.get('r1').status).toBe('completed');
        });

        it('si la guía trae un VIN de más, no cierra y no escribe nada', async () => {
            const { store, useCase } = setup();
            await rejectsWith(useCase.execute({ receptionIds: ['r1', 'r2'], deliveryNoteNumber: 'G1', guideVins: ['VINR1', 'VINR2', 'VINR3'] }), 'guide_vins_mismatch');
            expect(store.get('r1').status).toBe('in_progress');
            expect(store.calls).not.toContain('completeReceptions');
            expect(store.notes.size).toBe(0);
        });

        it('si la guía trae menos VIN que la tanda, tampoco cierra', async () => {
            const { useCase } = setup();
            await rejectsWith(useCase.execute({ receptionIds: ['r1', 'r2'], guideVins: ['VINR1'] }), 'guide_vins_mismatch');
        });

        it('una guía sin ningún VIN leído no pasa', async () => {
            const { useCase } = setup();
            await rejectsWith(useCase.execute({ receptionIds: ['r1', 'r2'], guideVins: [] }), 'guide_vins_mismatch');
        });

        it('sin guía (sin VIN que comparar) cierra como antes', async () => {
            const { store, useCase } = setup();
            await useCase.execute({ receptionIds: ['r1', 'r2'] });
            expect(store.get('r2').status).toBe('completed');
        });
    });

    describe('rechazos: no se escribe nada', () => {
        it('ninguna recepción indicada', async () => {
            const { useCase } = setup();
            await rejectsWith(useCase.execute({ receptionIds: [] }), 'no_receptions_selected');
        });
        it('una recepción que no existe', async () => {
            const { store, useCase } = setup();
            await rejectsWith(useCase.execute({ receptionIds: ['r1', 'no-existe'], deliveryNoteNumber: 'G1' }), 'reception_not_found');
            expect(store.get('r1').status).toBe('in_progress');
            expect(store.notes.size).toBe(0);
        });
        it('una recepción que ya estaba cerrada', async () => {
            const { store, useCase } = setup();
            await useCase.execute({ receptionIds: ['r1'] });
            await rejectsWith(useCase.execute({ receptionIds: ['r1', 'r2'], deliveryNoteNumber: 'G2' }), 'reception_already_completed');
            expect(store.get('r2').status).toBe('in_progress');
            expect(store.notes.size).toBe(0);
        });
    });

    it('cerrar sin número conserva la guía que la recepción ya tenía (indicada al registrarla)', async () => {
        const { store, useCase } = setup();
        store.get('r1').deliveryNoteId = 'n0';
        const result = await useCase.execute({ receptionIds: ['r1', 'r2'] });
        expect(result.deliveryNoteId).toBeNull();
        expect(store.get('r1').deliveryNoteId).toBe('n0');
        expect(store.get('r2').deliveryNoteId).toBeNull();
        expect(store.get('r1').status).toBe('completed');
    });

    it('si falla un paso a mitad, se deshace todo (transacción)', async () => {
        const { store } = setup();
        const failing: ReceptionBatchRepository = {
            list: store.repository.list,
            findDetail: store.repository.findDetail,
            summary: store.repository.summary,
            transaction: (work) =>
                store.repository.transaction((uow) =>
                    work({ ...uow, completeReceptions: async () => { throw new Error('se cayó la base'); } }),
                ),
        };
        await expect(new CompleteReceptionsUseCase(failing).execute({ receptionIds: ['r1'], deliveryNoteNumber: 'G1' })).rejects.toThrow('se cayó la base');
        expect(store.get('r1').status).toBe('in_progress');
    });
});
