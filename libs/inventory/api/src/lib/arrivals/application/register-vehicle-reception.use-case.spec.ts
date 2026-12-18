import type { VehicleReception } from '@gestyx/contracts-inventory';
import type { NewVehicleEvent } from '../../vehicles/vehicle-event';
import { ReceptionError } from './reception-error';
import {
    ArrivalToReceive,
    NewReception,
    NewVehicle,
    ReceptionRepository,
    ReceptionUnitOfWork,
} from './reception.repository';
import { RegisterVehicleReceptionUseCase } from './register-vehicle-reception.use-case';

const arrival: ArrivalToReceive = {
    id: 'a1',
    vin: 'LZWADAGA1PF012837',
    status: 'pending',
    engineNumber: null,
    plate: 'ABC-123',
    brandCode: '28',
    brand: 'CHEVROLET',
    modelCode: null,
    model: 'GROOVE 1.5',
    modelYear: 2026,
    mileage: 12,
    colorCode: null,
    color: 'ROJO',
    warehouseDmsId: '1',
    lastSeenAt: new Date('2026-12-18T10:00:00Z'),
};

/** Una base de datos falsa en memoria: registra qué se llamó y qué se escribió. */
class FakeStore {
    calls: string[] = [];
    vehicles: NewVehicle[] = [];
    receptions: NewReception[] = [];
    events: NewVehicleEvent[] = [];
    registered: { arrivalId: string; vehicleId: string }[] = [];

    arrival: ArrivalToReceive | null = { ...arrival };
    locations = new Map([['l1', { id: 'l1', warehouseId: 'w1' }], ['l-otra', { id: 'l-otra', warehouseId: 'w-otra' }]]);
    boxes = new Map([['b1', { id: 'b1', locationId: 'l1' }], ['b-otro', { id: 'b-otro', locationId: 'l-otra' }]]);
    warehousesByDmsId = new Map([['1', 'w1']]);
    existingVins = new Set<string>();
    notes = new Map<string, string>(); // número de guía → id

    private snapshot() {
        return [[...this.vehicles], [...this.receptions], [...this.registered], [...this.events]] as const;
    }

    /** Hace lo mismo que una transacción de verdad: si el trabajo falla, se deshace todo lo escrito. */
    readonly repository: ReceptionRepository = {
        transaction: async <T>(work: (uow: ReceptionUnitOfWork) => Promise<T>): Promise<T> => {
            const before = this.snapshot();
            try {
                return await work(this.uow);
            } catch (error) {
                [this.vehicles, this.receptions, this.registered, this.events] = [[...before[0]], [...before[1]], [...before[2]], [...before[3]]];
                throw error;
            }
        },
    };

    private readonly uow: ReceptionUnitOfWork = {
        lockArrival: async () => (this.calls.push('lockArrival'), this.arrival),
        findLocation: async (id) => this.locations.get(id) ?? null,
        findBox: async (id) => this.boxes.get(id) ?? null,
        findWarehouseIdByDmsId: async (dmsId) => this.warehousesByDmsId.get(dmsId) ?? null,
        vehicleExists: async (vin) => this.existingVins.has(vin),
        findOrCreateDeliveryNote: async (number) => {
            this.calls.push('findOrCreateDeliveryNote');
            if (!this.notes.has(number)) {
                this.notes.set(number, `n${this.notes.size + 1}`);
            }
            return this.notes.get(number) ?? '';
        },
        createVehicle: async (v) => (this.calls.push('createVehicle'), this.vehicles.push(v), 'v1'),
        createReception: async (r) => {
            this.calls.push('createReception');
            this.receptions.push(r);
            return { id: 'r1', ...r, receivedAt: r.receivedAt.toISOString() } as VehicleReception;
        },
        recordVehicleEvent: async (e) => (this.calls.push('recordVehicleEvent'), void this.events.push(e)),
        markArrivalRegistered: async (arrivalId, vehicleId) => {
            this.calls.push('markArrivalRegistered');
            this.registered.push({ arrivalId, vehicleId });
        },
    };
}

const setup = () => {
    const store = new FakeStore();
    return { store, useCase: new RegisterVehicleReceptionUseCase(store.repository) };
};

const rejectsWith = async (promise: Promise<unknown>, code: string) => {
    await expect(promise).rejects.toBeInstanceOf(ReceptionError);
    await expect(promise).rejects.toMatchObject({ code });
};

describe('RegisterVehicleReceptionUseCase', () => {
    describe('guía de remisión', () => {
        it('con número, crea la guía (normalizada) y vincula la recepción, todo en la misma transacción', async () => {
            const { store, useCase } = setup();
            await useCase.execute({ arrivalId: 'a1', locationId: 'l1', deliveryNoteNumber: ' t001 - 004582 ' });
            expect([...store.notes.keys()]).toEqual(['T001-004582']);
            expect(store.receptions[0].deliveryNoteId).toBe('n1');
            expect(store.calls).toEqual(['lockArrival', 'createVehicle', 'findOrCreateDeliveryNote', 'createReception', 'recordVehicleEvent', 'markArrivalRegistered']);
        });

        it('sin número (o en blanco) no toca guías y la recepción queda sin guía', async () => {
            const { store, useCase } = setup();
            await useCase.execute({ arrivalId: 'a1', locationId: 'l1', deliveryNoteNumber: '   ' });
            expect(store.calls).not.toContain('findOrCreateDeliveryNote');
            expect(store.receptions[0].deliveryNoteId).toBeNull();
        });

        it('si la guía ya existía la reutiliza', async () => {
            const { store, useCase } = setup();
            store.notes.set('G1', 'n-previa');
            await useCase.execute({ arrivalId: 'a1', locationId: 'l1', deliveryNoteNumber: 'g1' });
            expect(store.receptions[0].deliveryNoteId).toBe('n-previa');
            expect(store.notes.size).toBe(1);
        });
    });

    describe('checklist de ingreso', () => {
        it('guarda el checklist normalizado en la recepción', async () => {
            const { store, useCase } = setup();
            await useCase.execute({ arrivalId: 'a1', locationId: 'l1', checklist: { items: { jack: true, towPin: false }, keyCopies: 2, otherAccessories: ' tapetes ' } });
            expect(store.receptions[0].checklist).toEqual({ version: 1, items: { jack: true, towPin: false }, keyCopies: 2, otherAccessories: 'tapetes' });
        });

        it('sin checklist, la recepción queda sin él', async () => {
            const { store, useCase } = setup();
            await useCase.execute({ arrivalId: 'a1', locationId: 'l1' });
            expect(store.receptions[0].checklist).toBeNull();
        });

        it('un checklist inválido se rechaza antes de abrir la transacción: no se guarda nada', async () => {
            const { store, useCase } = setup();
            await expect(useCase.execute({ arrivalId: 'a1', locationId: 'l1', checklist: { items: { radio: true } } })).rejects.toMatchObject({ code: 'invalid_checklist' });
            expect(store.calls).toEqual([]);
            expect(store.vehicles).toEqual([]);
        });
    });

    describe('recepción correcta', () => {
        it('crea el vehículo y la recepción y marca el arrival como registrado', async () => {
            const { store, useCase } = setup();
            const result = await useCase.execute({ arrivalId: 'a1', locationId: 'l1', boxId: 'b1', mileage: 20, notes: ' ok ', receivedByEmail: 'ana@empresa.com' });

            expect(store.vehicles).toEqual([
                expect.objectContaining({ vin: 'LZWADAGA1PF012837', brandCode: '28', warehouseId: 'w1', locationId: 'l1', boxId: 'b1', mileage: 20, syncedAt: arrival.lastSeenAt }),
            ]);
            expect(store.receptions).toEqual([
                expect.objectContaining({ arrivalId: 'a1', vehicleId: 'v1', locationId: 'l1', boxId: 'b1', mileage: 20, receivedByEmail: 'ana@empresa.com', notes: 'ok' }),
            ]);
            expect(store.registered).toEqual([{ arrivalId: 'a1', vehicleId: 'v1' }]);
            // Su primer evento en el diario: recibido, con la recepción que lo originó.
            expect(store.events).toEqual([
                expect.objectContaining({ vehicleId: 'v1', type: 'received', toLocationId: 'l1', toBoxId: 'b1', receptionId: 'r1', actorEmail: 'ana@empresa.com', notes: 'ok' }),
            ]);
            expect(result).toMatchObject({ arrivalId: 'a1', vehicleId: 'v1' });
        });

        it('un VIN en needs_review (longitud inválida) también se recibe', async () => {
            const { store, useCase } = setup();
            store.arrival = { ...arrival, vin: 'LZWADAGA1PF0128371', status: 'needs_review' };
            await useCase.execute({ arrivalId: 'a1', locationId: 'l1' });
            expect(store.vehicles).toEqual([expect.objectContaining({ vin: 'LZWADAGA1PF0128371' })]);
            expect(store.registered).toEqual([{ arrivalId: 'a1', vehicleId: 'v1' }]);
        });

        it('bloquea el arrival ANTES de escribir nada', async () => {
            const { store, useCase } = setup();
            await useCase.execute({ arrivalId: 'a1', locationId: 'l1' });
            expect(store.calls).toEqual(['lockArrival', 'createVehicle', 'createReception', 'recordVehicleEvent', 'markArrivalRegistered']);
        });

        it('el box es opcional y el kilometraje, si falta, es el del DMS', async () => {
            const { store, useCase } = setup();
            await useCase.execute({ arrivalId: 'a1', locationId: 'l1' });
            expect(store.vehicles[0]).toMatchObject({ boxId: null, mileage: 12 });
            expect(store.receptions[0]).toMatchObject({ boxId: null, mileage: 12, receivedByEmail: null, notes: null });
        });
    });

    describe('cosas que no existen', () => {
        it('arrival', async () => {
            const { store, useCase } = setup();
            store.arrival = null;
            await rejectsWith(useCase.execute({ arrivalId: 'x', locationId: 'l1' }), 'arrival_not_found');
        });
        it('ubicación', async () => {
            const { useCase } = setup();
            await rejectsWith(useCase.execute({ arrivalId: 'a1', locationId: 'no-existe' }), 'location_not_found');
        });
        it('box', async () => {
            const { useCase } = setup();
            await rejectsWith(useCase.execute({ arrivalId: 'a1', locationId: 'l1', boxId: 'no-existe' }), 'box_not_found');
        });
    });

    describe('rechazos de las reglas: no se escribe nada', () => {
        const cases: [string, (s: FakeStore) => void, { locationId?: string; boxId?: string }][] = [
            ['arrival_not_receivable', (s) => (s.arrival = { ...arrival, status: 'registered' }), {}],
            ['arrival_not_receivable', (s) => (s.arrival = { ...arrival, status: 'discarded' }), {}],
            ['missing_brand_code', (s) => (s.arrival = { ...arrival, brandCode: null }), {}],
            ['arrival_without_warehouse', (s) => (s.arrival = { ...arrival, warehouseDmsId: null }), {}],
            ['warehouse_not_in_gestyx', (s) => s.warehousesByDmsId.clear(), {}],
            ['location_not_in_warehouse', () => undefined, { locationId: 'l-otra' }],
            ['box_not_in_location', () => undefined, { boxId: 'b-otro' }],
        ];
        it.each(cases)('%s', async (code, prepare, extra) => {
            const { store, useCase } = setup();
            prepare(store);
            await rejectsWith(useCase.execute({ arrivalId: 'a1', locationId: 'l1', ...extra }), code);
            expect(store.vehicles).toEqual([]);
            expect(store.receptions).toEqual([]);
            expect(store.registered).toEqual([]);
            expect(store.events).toEqual([]);
        });
    });

    it('si ya existe un vehículo con ese VIN, lo rechaza', async () => {
        const { store, useCase } = setup();
        store.existingVins.add('LZWADAGA1PF012837');
        await rejectsWith(useCase.execute({ arrivalId: 'a1', locationId: 'l1' }), 'vehicle_already_exists');
        expect(store.vehicles).toEqual([]);
    });

    it('si falla un paso a mitad, se deshace lo que ya se había escrito (transacción)', async () => {
        const { store } = setup();
        const failing: ReceptionRepository = {
            transaction: (work) =>
                store.repository.transaction((uow) =>
                    work({ ...uow, createReception: async () => { throw new Error('se cayó la base'); } }),
                ),
        };
        await expect(new RegisterVehicleReceptionUseCase(failing).execute({ arrivalId: 'a1', locationId: 'l1' })).rejects.toThrow('se cayó la base');
        expect(store.vehicles).toEqual([]);
        expect(store.registered).toEqual([]);
        expect(store.events).toEqual([]);
    });
});
