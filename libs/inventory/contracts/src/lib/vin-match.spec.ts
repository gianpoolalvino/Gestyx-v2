import { canonicalVin, compareVins } from './vin-match';

describe('canonicalVin', () => {
    it('deja mayúsculas, sin espacios ni signos', () => {
        expect(canonicalVin(' lzwadaga6vb 050617 ')).toBe('LZWADAGA6VB050617');
        expect(canonicalVin('LZW-ADAGA6VB050617')).toBe('LZWADAGA6VB050617');
    });

    it('resuelve las confusiones de la lectura óptica: O y Q son 0, I es 1', () => {
        expect(canonicalVin('LZWADAGA6VBO5O617')).toBe('LZWADAGA6VB050617');
        expect(canonicalVin('LZWADAGAQVB1O5O617')).toBe(canonicalVin('LZWADAGA0VB1050617'));
        expect(canonicalVin('LZWADAGAIVB050617')).toBe('LZWADAGA1VB050617');
    });
});

describe('compareVins', () => {
    const batch = ['LZWADAGA6VB050617', 'LZWADAGA2VB052977'];

    it('ok cuando la guía trae exactamente los de la tanda, en cualquier orden', () => {
        expect(compareVins(batch, ['lzwadaga2vb052977', 'LZWADAGA6VB050617'])).toMatchObject({ ok: true, missing: [], extra: [], matched: batch });
    });

    it('si la guía trae 3 y la tanda 2, sobra uno y no es ok', () => {
        const result = compareVins(batch, [...batch, 'LZWADAGA9VB053215']);
        expect(result.ok).toBe(false);
        expect(result.extra).toEqual(['LZWADAGA9VB053215']);
        expect(result.missing).toEqual([]);
    });

    it('si la guía trae menos, falta alguno de la tanda', () => {
        const result = compareVins(batch, [batch[0]]);
        expect(result).toMatchObject({ ok: false, missing: [batch[1]], extra: [], matched: [batch[0]] });
    });

    it('los repetidos cuentan una vez y la O leída por 0 no es una diferencia', () => {
        expect(compareVins(batch, ['LZWADAGA6VB050617', 'LZWADAGA6VBO5O617', 'LZWADAGA2VB052977']).ok).toBe(true);
    });

    it('una tanda vacía nunca es ok', () => {
        expect(compareVins([], []).ok).toBe(false);
    });
});
