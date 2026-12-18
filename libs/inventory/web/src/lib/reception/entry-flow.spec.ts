import type { Arrival } from '@gestyx/contracts-inventory';
import { EntryItem, allArrivedItems, arrivedCount, emptyChecklist, isKeyCopiesInvalid, isMileageInvalid, label, newDraft, nextPendingKey, pendingCount, positionOf, toChecklistPayload } from './entry-flow';

const arrival = (mileage: number | null = 12) => ({ id: 'a1', vin: 'LZWADAGA6VB050617', mileage }) as Arrival;
const draft = (over: Partial<EntryItem['draft']> = {}): EntryItem['draft'] => ({ locationId: '', boxId: '', mileage: '', notes: '', checklist: emptyChecklist(), photos: {}, detailPhotos: [], ...over });
const item = (key: string, state: 'pending' | 'saved' = 'pending', over: Partial<EntryItem['draft']> = {}): EntryItem => ({
  key, vin: key, label: key, arrival: null, state, draft: draft(over), receptionId: null, place: '',
});

describe('label', () => {
  it('une marca y modelo, o dice «Vehículo»', () => {
    expect(label('CHEVROLET', 'GROOVE')).toBe('CHEVROLET GROOVE');
    expect(label(null, 'GROOVE')).toBe('GROOVE');
    expect(label(null, null)).toBe('Vehículo');
  });
});

describe('newDraft', () => {
  it('trae el kilometraje del DMS y deja vacío lo demás', () => {
    expect(newDraft(arrival(12))).toEqual(draft({ mileage: '12' }));
    expect(newDraft(arrival(null)).mileage).toBe('');
  });
});

describe('isMileageInvalid', () => {
  it('vacío o solo dígitos es válido; letras o signos no', () => {
    expect(isMileageInvalid('')).toBe(false);
    expect(isMileageInvalid(' 120 ')).toBe(false);
    expect(isMileageInvalid('12a')).toBe(true);
    expect(isMileageInvalid('-5')).toBe(true);
    expect(isMileageInvalid('1.5')).toBe(true);
  });
});

describe('nextPendingKey', () => {
  const items = [item('a', 'saved'), item('b'), item('c', 'saved'), item('d')];

  it('el siguiente pendiente después del actual', () => {
    expect(nextPendingKey(items, 'b')).toBe('d');
    expect(nextPendingKey(items, 'a')).toBe('b');
  });

  it('si no hay más adelante, da la vuelta al primero que quede', () => {
    expect(nextPendingKey(items, 'd')).toBe('b');
  });

  it('sin actual, el primer pendiente', () => {
    expect(nextPendingKey(items, null)).toBe('b');
  });

  it('si no queda ninguno, null', () => {
    expect(nextPendingKey([item('a', 'saved')], 'a')).toBeNull();
    expect(nextPendingKey([], null)).toBeNull();
  });
});

describe('positionOf y pendingCount', () => {
  const items = [item('a', 'saved'), item('b'), item('c')];
  it('lugar en la tanda', () => {
    expect(positionOf(items, 'b')).toEqual({ position: 2, total: 3 });
    expect(positionOf(items, 'zzz')).toEqual({ position: 1, total: 3 });
  });
  it('cuenta los pendientes', () => {
    expect(pendingCount(items)).toBe(2);
  });
});

describe('checklist', () => {
  it('cuenta lo que llegó: lo marcado y «Llaves»', () => {
    expect(arrivedCount(emptyChecklist())).toBe(0);
    // cuentan los marcados y «Llaves» si hay al menos una copia; un «no llegó» o 0 copias no suman
    expect(arrivedCount({ items: { jack: true, spareTire: false }, keyCopies: '2', otherAccessories: '' })).toBe(2);
    expect(arrivedCount({ items: {}, keyCopies: '0', otherAccessories: '' })).toBe(0);
    expect(arrivedCount({ items: {}, keyCopies: 'x', otherAccessories: '' })).toBe(0);
  });

  it('las copias de llaves son un entero de 0 a 20, o vacío', () => {
    expect(isKeyCopiesInvalid('')).toBe(false);
    expect(isKeyCopiesInvalid('0')).toBe(false);
    expect(isKeyCopiesInvalid('20')).toBe(false);
    expect(isKeyCopiesInvalid('21')).toBe(true);
    expect(isKeyCopiesInvalid('1.5')).toBe(true);
    expect(isKeyCopiesInvalid('-1')).toBe(true);
  });

  it('sin nada contestado no manda checklist', () => {
    expect(toChecklistPayload(emptyChecklist())).toBeNull();
  });

  it('manda la versión, el texto recortado y lo que no se marcó como «no llegó»', () => {
    const payload = toChecklistPayload({ items: { jack: true }, keyCopies: ' 2 ', otherAccessories: ' tapetes ' });
    expect(payload).toMatchObject({ version: 1, keyCopies: 2, otherAccessories: 'tapetes' });
    expect(payload?.items.jack).toBe(true);
    expect(payload?.items.spareTire).toBe(false);
    expect(Object.keys(payload?.items ?? {})).toHaveLength(11);
  });

  it('«Todo llegó» deja los 11 puntos en true', () => {
    expect(Object.values(allArrivedItems())).toEqual(Array(11).fill(true));
  });

  it('solo «otros accesorios» también cuenta', () => {
    expect(toChecklistPayload({ items: {}, keyCopies: '', otherAccessories: 'cubre asientos' })).toMatchObject({ items: {}, keyCopies: null, otherAccessories: 'cubre asientos' });
  });
});
