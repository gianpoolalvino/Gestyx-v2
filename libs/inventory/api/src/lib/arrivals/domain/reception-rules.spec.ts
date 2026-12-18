import { checkReception, ReceptionFacts } from './reception-rules';

const ok: ReceptionFacts = {
    arrival: { status: 'pending', brandCode: '28', warehouseDmsId: '1' },
    warehouseId: 'w1',
    location: { id: 'l1', warehouseId: 'w1' },
    box: { locationId: 'l1' },
};

describe('checkReception', () => {
    it('acepta un arrival pending con ubicación de su bodega y box de esa ubicación', () => {
        expect(checkReception(ok)).toBeNull();
    });

    it('el box es opcional', () => {
        expect(checkReception({ ...ok, box: null })).toBeNull();
    });

    describe('estado del arrival: se recibe un pending o un needs_review', () => {
        it('acepta un needs_review (VIN con observación): igual entra', () => {
            expect(checkReception({ ...ok, arrival: { ...ok.arrival, status: 'needs_review' } })).toBeNull();
        });
        it.each(['registered', 'discarded'] as const)('rechaza %s', (status) => {
            expect(checkReception({ ...ok, arrival: { ...ok.arrival, status } })).toBe('arrival_not_receivable');
        });
    });

    describe('código de marca obligatorio', () => {
        it.each([null, '', '   '])('rechaza %p', (brandCode) => {
            expect(checkReception({ ...ok, arrival: { ...ok.arrival, brandCode } })).toBe('missing_brand_code');
        });
    });

    describe('bodega', () => {
        it('rechaza si el DMS no dijo la bodega', () => {
            expect(checkReception({ ...ok, arrival: { ...ok.arrival, warehouseDmsId: null } })).toBe('arrival_without_warehouse');
        });

        it('rechaza si Gestyx aún no tiene esa bodega', () => {
            expect(checkReception({ ...ok, warehouseId: null })).toBe('warehouse_not_in_gestyx');
        });
    });

    it('rechaza una ubicación que es de otra bodega', () => {
        expect(checkReception({ ...ok, location: { id: 'l9', warehouseId: 'OTRA' }, box: null })).toBe('location_not_in_warehouse');
    });

    it('rechaza un box que es de otra ubicación', () => {
        expect(checkReception({ ...ok, box: { locationId: 'OTRA' } })).toBe('box_not_in_location');
    });

    it('si hay varios problemas, devuelve el más general primero', () => {
        const bad: ReceptionFacts = {
            arrival: { status: 'registered', brandCode: null, warehouseDmsId: null },
            warehouseId: null,
            location: { id: 'l9', warehouseId: 'OTRA' },
            box: { locationId: 'OTRA' },
        };
        expect(checkReception(bad)).toBe('arrival_not_receivable');
        expect(checkReception({ ...bad, arrival: { ...bad.arrival, status: 'pending' } })).toBe('missing_brand_code');
    });
});
