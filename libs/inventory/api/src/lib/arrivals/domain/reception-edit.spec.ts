import type { ReceptionChecklist } from '@gestyx/contracts-inventory';
import { EditableValues, cleanNotes, editNote, planReceptionEdit, sameChecklist } from './reception-edit';

const checklist = (items: ReceptionChecklist['items'] = { jack: true }, keyCopies: number | null = 2, other: string | null = null): ReceptionChecklist => ({ version: 1, items, keyCopies, otherAccessories: other });
const current = (over: Partial<EditableValues> = {}): EditableValues => ({ mileage: 9, notes: 'rayón', checklist: checklist(), ...over });

describe('sameChecklist', () => {
    it('no importa el orden de las claves (la base de datos las reordena)', () => {
        expect(sameChecklist(checklist({ jack: true, wipers: false }), checklist({ wipers: false, jack: true }))).toBe(true);
    });
    it('distingue un valor, las copias de llaves y los otros accesorios', () => {
        expect(sameChecklist(checklist({ jack: true }), checklist({ jack: false }))).toBe(false);
        expect(sameChecklist(checklist({ jack: true }), checklist({}))).toBe(false); // sin contestar ≠ no llegó
        expect(sameChecklist(checklist({}, 1), checklist({}, 2))).toBe(false);
        expect(sameChecklist(checklist({}, null, 'a'), checklist({}, null, 'b'))).toBe(false);
    });
    it('null solo es igual a null', () => {
        expect(sameChecklist(null, null)).toBe(true);
        expect(sameChecklist(null, checklist())).toBe(false);
        expect(sameChecklist(checklist(), null)).toBe(false);
    });
});

describe('cleanNotes', () => {
    it('recorta, y vacío vale como sin observación; undefined se deja como está', () => {
        expect(cleanNotes('  hola ')).toBe('hola');
        expect(cleanNotes('   ')).toBeNull();
        expect(cleanNotes(null)).toBeNull();
        expect(cleanNotes(undefined)).toBeUndefined();
    });
});

describe('planReceptionEdit', () => {
    it('sin cambios reales no hay nada que guardar', () => {
        const plan = planReceptionEdit(current(), { mileage: 9, notes: ' rayón ', checklist: checklist() });
        expect(plan).toEqual({ changes: {}, changedFields: [] });
    });

    it('lo que no se manda no se toca', () => {
        expect(planReceptionEdit(current(), {})).toEqual({ changes: {}, changedFields: [] });
    });

    it('cambia el kilometraje y lo dice con antes → después', () => {
        const plan = planReceptionEdit(current(), { mileage: 12 });
        expect(plan.changes).toEqual({ mileage: 12 });
        expect(plan.changedFields).toEqual(['kilometraje (9 → 12)']);
    });

    it('se puede borrar el kilometraje, las observaciones y el checklist con null', () => {
        const plan = planReceptionEdit(current(), { mileage: null, notes: null, checklist: null });
        expect(plan.changes).toEqual({ mileage: null, notes: null, checklist: null });
        expect(plan.changedFields).toEqual(['kilometraje (9 → sin dato)', 'observaciones', 'checklist']);
    });

    it('completar un checklist que estaba vacío cuenta como cambio', () => {
        const plan = planReceptionEdit(current({ checklist: null }), { checklist: checklist({ jack: true }) });
        expect(plan.changedFields).toEqual(['checklist']);
        expect(plan.changes.checklist?.items.jack).toBe(true);
    });

    it('las observaciones se guardan recortadas', () => {
        expect(planReceptionEdit(current(), { notes: '  otra  ' }).changes.notes).toBe('otra');
    });
});

describe('editNote', () => {
    it('une lo corregido', () => {
        expect(editNote(['observaciones', 'checklist'])).toBe('Corregido: observaciones, checklist');
    });
});
