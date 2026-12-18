import { normalizeDeliveryNoteNumber } from './delivery-note-number';

describe('normalizeDeliveryNoteNumber', () => {
    it('quita espacios y pasa a mayúsculas', () => {
        expect(normalizeDeliveryNoteNumber(' t001 - 004582 ')).toBe('T001-004582');
    });
    it('quita también tabuladores y saltos de línea', () => {
        expect(normalizeDeliveryNoteNumber('T001\t-\n004582')).toBe('T001-004582');
    });
    it('sin número devuelve vacío (la guía es opcional)', () => {
        expect(normalizeDeliveryNoteNumber(undefined)).toBe('');
        expect(normalizeDeliveryNoteNumber(null)).toBe('');
        expect(normalizeDeliveryNoteNumber('   ')).toBe('');
    });
});
