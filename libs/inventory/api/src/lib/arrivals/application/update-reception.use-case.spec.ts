import type { ReceptionChecklist, ReceptionDetail } from '@gestyx/contracts-inventory';
import { NewVehicleEvent } from '../../vehicles/vehicle-event';
import { ReceptionPatch } from '../domain/reception-edit';
import { ReceptionBatchRepository, ReceptionBatchUnitOfWork } from './reception-batch.repository';
import { ReceptionError } from './reception-error';
import { UpdateReceptionUseCase } from './update-reception.use-case';

interface Stored {
    vehicleId: string;
    mileage: number | null;
    notes: string | null;
    checklist: ReceptionChecklist | null;
}

/** Una base de datos falsa en memoria; si el trabajo falla se deshace, como una transacción. */
class FakeStore {
    receptions = new Map<string, Stored>([['r1', { vehicleId: 'v1', mileage: 9, notes: 'rayón', checklist: null }]]);
    vehicleMileage = new Map<string, number | null>([['v1', 9]]);
    events: NewVehicleEvent[] = [];
    writes: string[] = [];

    readonly repository: ReceptionBatchRepository = {
        list: async () => [],
        summary: async () => ({ receivedSince: 0, inProgress: 0, pendingArrivals: 0, needsReview: 0 }),
        findDetail: async (id) => (this.receptions.has(id) ? ({ id } as ReceptionDetail) : null),
        transaction: async <T>(work: (uow: ReceptionBatchUnitOfWork) => Promise<T>): Promise<T> => {
            const before = { receptions: new Map(this.receptions), vehicleMileage: new Map(this.vehicleMileage), events: [...this.events] };
            try {
                return await work(this.uow);
            } catch (error) {
                Object.assign(this, before);
                throw error;
            }
        },
    };

    private readonly uow: ReceptionBatchUnitOfWork = {
        lockReceptions: async () => [],
        findOrCreateDeliveryNote: async () => 'n',
        completeReceptions: async () => undefined,
        lockReceptionForEdit: async (id) => {
            const stored = this.receptions.get(id);
            return stored ? { id, ...stored, vehicleMileage: this.vehicleMileage.get(stored.vehicleId) ?? null } : null;
        },
        updateReception: async (id, changes: ReceptionPatch) => {
            this.writes.push('updateReception');
            const stored = this.receptions.get(id);
            if (stored) {
                this.receptions.set(id, { ...stored, ...changes } as Stored);
            }
        },
        updateVehicleMileage: async (vehicleId, mileage) => {
            this.writes.push('updateVehicleMileage');
            this.vehicleMileage.set(vehicleId, mileage);
        },
        recordVehicleEvent: async (event) => {
            this.writes.push('recordVehicleEvent');
            this.events.push(event);
        },
    };
}

const setup = () => {
    const store = new FakeStore();
    return { store, useCase: new UpdateReceptionUseCase(store.repository) };
};
const rejectsWith = async (promise: Promise<unknown>, code: string) => {
    await expect(promise).rejects.toBeInstanceOf(ReceptionError);
    await expect(promise).rejects.toMatchObject({ code });
};

describe('UpdateReceptionUseCase', () => {
    it('corrige el kilometraje, el vehículo lo sigue y queda una línea en el diario', async () => {
        const { store, useCase } = setup();
        const detail = await useCase.execute({ receptionId: 'r1', mileage: 12, editedByEmail: 'ana@x.com' });

        expect(detail.id).toBe('r1');
        expect(store.receptions.get('r1')?.mileage).toBe(12);
        expect(store.vehicleMileage.get('v1')).toBe(12);
        expect(store.events).toHaveLength(1);
        expect(store.events[0]).toMatchObject({ vehicleId: 'v1', type: 'reception_edited', actorEmail: 'ana@x.com', notes: 'Corregido: kilometraje (9 → 12)' });
    });

    it('si el vehículo ya tiene otro kilometraje (cambió después), solo se corrige la recepción', async () => {
        const { store, useCase } = setup();
        store.vehicleMileage.set('v1', 500);
        await useCase.execute({ receptionId: 'r1', mileage: 12 });
        expect(store.receptions.get('r1')?.mileage).toBe(12);
        expect(store.vehicleMileage.get('v1')).toBe(500);
    });

    it('completa el checklist y corrige las observaciones en un solo paso (un solo evento)', async () => {
        const { store, useCase } = setup();
        await useCase.execute({ receptionId: 'r1', notes: ' otra ', checklist: { items: { jack: true, wipers: false }, keyCopies: 2 } });
        expect(store.receptions.get('r1')?.notes).toBe('otra');
        expect(store.receptions.get('r1')?.checklist).toMatchObject({ version: 1, keyCopies: 2 });
        expect(store.events).toHaveLength(1);
        expect(store.events[0].notes).toBe('Corregido: observaciones, checklist');
    });

    it('corregir con los mismos valores no escribe nada ni deja rastro', async () => {
        const { store, useCase } = setup();
        await useCase.execute({ receptionId: 'r1', mileage: 9, notes: ' rayón ' });
        expect(store.writes).toEqual([]);
        expect(store.events).toEqual([]);
    });

    it('un checklist vacío con null borra el que había', async () => {
        const { store, useCase } = setup();
        await useCase.execute({ receptionId: 'r1', checklist: { items: { jack: true } } });
        await useCase.execute({ receptionId: 'r1', checklist: null });
        expect(store.receptions.get('r1')?.checklist).toBeNull();
        expect(store.events.map((e) => e.notes)).toEqual(['Corregido: checklist', 'Corregido: checklist']);
    });

    it('sin nada que corregir: nothing_to_update', async () => {
        const { useCase } = setup();
        await rejectsWith(useCase.execute({ receptionId: 'r1' }), 'nothing_to_update');
    });

    it('un checklist con claves inventadas se rechaza antes de tocar nada', async () => {
        const { store, useCase } = setup();
        await rejectsWith(useCase.execute({ receptionId: 'r1', checklist: { items: { inventado: true } } }), 'invalid_checklist');
        expect(store.writes).toEqual([]);
    });

    it('una recepción que no existe: reception_not_found', async () => {
        const { useCase } = setup();
        await rejectsWith(useCase.execute({ receptionId: 'nope', mileage: 1 }), 'reception_not_found');
    });

    it('si falla un paso a mitad, se deshace todo (transacción)', async () => {
        const { store } = setup();
        const original = store.repository.transaction;
        // El evento falla al final: lo escrito antes debe deshacerse.
        const failing: ReceptionBatchRepository = {
            ...store.repository,
            transaction: (work) =>
                original((uow) =>
                    work({
                        ...uow,
                        recordVehicleEvent: async () => {
                            throw new Error('falló el diario');
                        },
                    }),
                ),
        };
        await expect(new UpdateReceptionUseCase(failing).execute({ receptionId: 'r1', mileage: 99 })).rejects.toThrow('falló el diario');
        expect(store.receptions.get('r1')?.mileage).toBe(9);
        expect(store.vehicleMileage.get('v1')).toBe(9);
    });
});
