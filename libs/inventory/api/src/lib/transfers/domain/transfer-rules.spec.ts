import { TransferFacts, checkTransfer, cleanText } from './transfer-rules';

const facts = (over: { vehicle?: Partial<TransferFacts['vehicle']>; toLocation?: Partial<TransferFacts['toLocation']>; toBox?: TransferFacts['toBox'] } = {}): TransferFacts => ({
    vehicle: { warehouseId: 'w1', locationId: 'l1', hasOpenReception: false, ...over.vehicle },
    toLocation: { id: 'l2', warehouseId: 'w1', ...over.toLocation },
    toBox: over.toBox ?? null,
});

describe('checkTransfer', () => {
    it('una ubicación distinta de la misma bodega se acepta, con o sin box', () => {
        expect(checkTransfer(facts())).toBeNull();
        expect(checkTransfer(facts({ toBox: { locationId: 'l2' } }))).toBeNull();
    });
    it('un vehículo en una tanda abierta no se traslada', () => {
        expect(checkTransfer(facts({ vehicle: { hasOpenReception: true } }))).toBe('reception_open');
    });
    it('sin ubicación de origen no se puede', () => {
        expect(checkTransfer(facts({ vehicle: { locationId: null } }))).toBe('vehicle_without_location');
    });
    it('a la misma ubicación no es un traslado', () => {
        expect(checkTransfer(facts({ toLocation: { id: 'l1' } }))).toBe('same_location');
    });
    it('a otra bodega no (es otro tipo de traslado); un vehículo sin bodega tampoco', () => {
        expect(checkTransfer(facts({ toLocation: { warehouseId: 'w2' } }))).toBe('location_not_in_warehouse');
        expect(checkTransfer(facts({ vehicle: { warehouseId: null } }))).toBe('location_not_in_warehouse');
    });
    it('el box debe ser de la ubicación destino', () => {
        expect(checkTransfer(facts({ toBox: { locationId: 'l1' } }))).toBe('box_not_in_location');
    });
    it('el orden: tanda abierta gana a todo lo demás', () => {
        expect(checkTransfer(facts({ vehicle: { hasOpenReception: true, locationId: null }, toLocation: { id: 'l1' } }))).toBe('reception_open');
    });
});

describe('cleanText', () => {
    it('recorta y vacío es nada', () => {
        expect(cleanText('  Juan ')).toBe('Juan');
        expect(cleanText('   ')).toBeNull();
        expect(cleanText(undefined)).toBeNull();
        expect(cleanText(null)).toBeNull();
    });
});
