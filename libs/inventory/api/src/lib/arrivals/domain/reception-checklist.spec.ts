import { normalizeChecklist } from './reception-checklist';

describe('normalizeChecklist', () => {
    it('sin checklist, o vacío, no guarda nada', () => {
        expect(normalizeChecklist(undefined)).toBeNull();
        expect(normalizeChecklist(null)).toBeNull();
        expect(normalizeChecklist({ items: {}, keyCopies: null, otherAccessories: '  ' })).toBeNull();
    });

    it('guarda lo contestado, con su versión, y recorta el texto libre', () => {
        expect(normalizeChecklist({ items: { jack: true, spareTire: false }, keyCopies: 2, otherAccessories: ' cubre asientos ' })).toEqual({
            version: 1,
            items: { jack: true, spareTire: false },
            keyCopies: 2,
            otherAccessories: 'cubre asientos',
        });
    });

    it('acepta un checklist parcial (los ítems sin contestar no aparecen)', () => {
        expect(normalizeChecklist({ items: { wipers: true } })).toEqual({ version: 1, items: { wipers: true }, keyCopies: null, otherAccessories: null });
    });

    it.each([
        ['una clave que no existe', { items: { radio: true } }],
        ['un valor que no es sí/no', { items: { jack: 'si' } }],
        ['items como lista', { items: [true] }],
        ['copias negativas', { keyCopies: -1 }],
        ['copias con decimales', { keyCopies: 1.5 }],
        ['demasiadas copias', { keyCopies: 21 }],
        ['copias como texto', { keyCopies: '2' }],
        ['otros accesorios que no es texto', { otherAccessories: 5 }],
        ['otros accesorios demasiado largo', { otherAccessories: 'x'.repeat(301) }],
    ])('rechaza %s', (_name, raw) => {
        expect(normalizeChecklist(raw as never)).toBe('invalid');
    });
});
