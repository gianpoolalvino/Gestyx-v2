import { hasValidVinLength, normalizeVin } from './vin';

describe('normalizeVin', () => {
    it('pasa a mayúsculas', () => {
        expect(normalizeVin('lzwadaga1pf012837')).toBe('LZWADAGA1PF012837');
    });

    it('quita los espacios de los extremos y los del medio', () => {
        expect(normalizeVin('  LZWADAGA 1PF012837 ')).toBe('LZWADAGA1PF012837');
    });
});

describe('hasValidVinLength', () => {
    it('acepta 17 caracteres', () => {
        expect(hasValidVinLength('LZWADAGA1PF012837')).toBe(true);
    });

    it('rechaza otros largos (los 18 de Perú y los 21 de Colombia)', () => {
        expect(hasValidVinLength('KMFHA17SPRC081061C')).toBe(false);
        expect(hasValidVinLength('')).toBe(false);
    });
});
