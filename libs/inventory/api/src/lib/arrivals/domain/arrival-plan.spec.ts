import { ArrivalData } from './arrival-data';
import { fingerprint } from './arrival-fingerprint';
import { planArrival } from './arrival-plan';

const base: ArrivalData = {
    vin: 'LZWADAGA1PF012837',
    engineNumber: null,
    plate: 'ABC-123',
    brandCode: '28',
    brand: 'CHEVROLET',
    modelCode: null,
    model: 'GROOVE 1.5',
    modelYear: 2026,
    mileage: 12,
    colorCode: null,
    color: 'ROJO METAL',
    warehouseDmsId: '1',
    locationDmsCode: '5',
};

describe('planArrival', () => {
    describe('vehículo que no estaba en el buzón', () => {
        it('lo crea como pending si el VIN mide 17', () => {
            const change = planArrival(base, null);
            expect(change).toMatchObject({ kind: 'create', status: 'pending', reviewReason: null });
        });

        it('lo crea como needs_review si el VIN no mide 17', () => {
            const change = planArrival({ ...base, vin: 'KMFHA17SPRC081061C' }, null);
            expect(change).toMatchObject({ kind: 'create', status: 'needs_review', reviewReason: 'invalid_vin_length' });
        });

        it('normaliza el VIN antes de guardarlo', () => {
            const change = planArrival({ ...base, vin: ' lzwadaga1pf012837 ' }, null);
            expect(change.kind === 'create' && change.data.vin).toBe('LZWADAGA1PF012837');
        });
    });

    describe('vehículo que ya estaba en el buzón', () => {
        const hash = fingerprint(base);

        it('solo anota que se volvió a ver si los datos son iguales', () => {
            const change = planArrival(base, { id: 'a1', status: 'pending', payloadHash: hash });
            expect(change).toEqual({ kind: 'seen', id: 'a1' });
        });

        it('actualiza los datos si cambiaron y sigue en el buzón (pending o needs_review)', () => {
            const changed = { ...base, mileage: 99 };
            for (const status of ['pending', 'needs_review'] as const) {
                const change = planArrival(changed, { id: 'a1', status, payloadHash: hash });
                expect(change).toMatchObject({ kind: 'update', id: 'a1', payloadHash: fingerprint(changed) });
            }
        });

        it('no toca los datos de uno ya registrado o descartado, aunque el DMS los haya cambiado', () => {
            const changed = { ...base, mileage: 99 };
            for (const status of ['registered', 'discarded'] as const) {
                const change = planArrival(changed, { id: 'a1', status, payloadHash: hash });
                expect(change).toEqual({ kind: 'seen', id: 'a1' });
            }
        });

        it('reconoce el mismo vehículo aunque el VIN llegue con otra forma (minúsculas o espacios)', () => {
            const change = planArrival({ ...base, vin: ' lzwadaga1pf012837' }, { id: 'a1', status: 'pending', payloadHash: hash });
            expect(change).toEqual({ kind: 'seen', id: 'a1' });
        });
    });
});
