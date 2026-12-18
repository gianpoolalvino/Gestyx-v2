import type { ReceptionListItem } from '@gestyx/contracts-inventory';
import { EMPTY_FILTERS, MIN_DATE, brandsOf, colorDot, endOfDay, filterReceptions, placeOf, startOfDay, timeAgo } from './reception-view';

function row(over: Partial<ReceptionListItem> = {}): ReceptionListItem {
  return {
    id: 'r', arrivalId: 'a', vehicleId: 'v', locationId: 'l', boxId: null, status: 'completed', completedAt: null,
    deliveryNoteId: null, mileage: null, receivedByEmail: null, receivedAt: '2026-12-18T10:00:00Z', notes: null, checklist: null,
    vin: 'LZWADAGA6VB050617', plate: null, brand: 'CHEVROLET', model: 'GROOVE', color: 'ROJO METAL',
    warehouseId: 'w1', warehouseName: 'DEMOS CHEVROLET', locationName: 'AV 68', boxName: null,
    ...over,
  };
}

describe('filterReceptions', () => {
  const rows = [
    row({ id: '1', vin: 'LZWADAGA6VB050617', brand: 'CHEVROLET', model: 'GROOVE' }),
    row({ id: '2', vin: 'KNADA817GVT149115', brand: 'KIA', model: 'Désire', status: 'in_progress', warehouseId: 'w2', plate: 'ABC123' }),
  ];

  it('sin filtros deja todo', () => {
    expect(filterReceptions(rows, EMPTY_FILTERS)).toHaveLength(2);
  });

  it('busca en el VIN, la placa, la marca y el modelo, sin importar mayúsculas ni tildes', () => {
    expect(filterReceptions(rows, { ...EMPTY_FILTERS, search: '050617' }).map((r) => r.id)).toEqual(['1']);
    expect(filterReceptions(rows, { ...EMPTY_FILTERS, search: 'abc' }).map((r) => r.id)).toEqual(['2']);
    expect(filterReceptions(rows, { ...EMPTY_FILTERS, search: 'desire' }).map((r) => r.id)).toEqual(['2']);
    expect(filterReceptions(rows, { ...EMPTY_FILTERS, search: ' kia ' }).map((r) => r.id)).toEqual(['2']);
  });

  it('filtra por estado, marca y bodega, y los filtros se suman', () => {
    expect(filterReceptions(rows, { ...EMPTY_FILTERS, status: 'in_progress' }).map((r) => r.id)).toEqual(['2']);
    expect(filterReceptions(rows, { ...EMPTY_FILTERS, brands: ['CHEVROLET'] }).map((r) => r.id)).toEqual(['1']);
    expect(filterReceptions(rows, { ...EMPTY_FILTERS, warehouseIds: ['w2'] }).map((r) => r.id)).toEqual(['2']);
    expect(filterReceptions(rows, { ...EMPTY_FILTERS, brands: ['KIA'], status: 'completed' })).toEqual([]);
  });

  it('con varias marcas o varias bodegas deja las de cualquiera de ellas', () => {
    expect(filterReceptions(rows, { ...EMPTY_FILTERS, brands: ['KIA', 'CHEVROLET'] }).map((r) => r.id)).toEqual(['1', '2']);
    expect(filterReceptions(rows, { ...EMPTY_FILTERS, warehouseIds: ['w1', 'w2'] }).map((r) => r.id)).toEqual(['1', '2']);
    expect(filterReceptions(rows, { ...EMPTY_FILTERS, brands: ['KIA', 'CHEVROLET'], warehouseIds: ['w2'] }).map((r) => r.id)).toEqual(['2']);
  });

  it('una recepción sin marca no pasa un filtro de marcas', () => {
    expect(filterReceptions([row({ id: '3', brand: null })], { ...EMPTY_FILTERS, brands: ['KIA'] })).toEqual([]);
  });
});

describe('brandsOf', () => {
  it('las marcas sin repetir, ordenadas y sin vacías', () => {
    expect(brandsOf([row({ brand: 'KIA' }), row({ brand: 'CHEVROLET' }), row({ brand: 'KIA' }), row({ brand: null })])).toEqual(['CHEVROLET', 'KIA']);
  });
});

describe('timeAgo', () => {
  const now = new Date('2026-12-18T12:00:00Z');
  const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString();

  it('minutos, horas con minutos, horas exactas y días', () => {
    expect(timeAgo(ago(0), now)).toBe('Ahora');
    expect(timeAgo(ago(28), now)).toBe('Hace 28 min');
    expect(timeAgo(ago(210), now)).toBe('Hace 3 h 30 min');
    expect(timeAgo(ago(120), now)).toBe('Hace 2 h');
    expect(timeAgo(ago(60 * 24 * 2 + 30), now)).toBe('Hace 2 d');
  });
});

describe('días', () => {
  it('el día va de medianoche a la medianoche siguiente', () => {
    const day = new Date(2026, 11, 18, 15, 30);
    expect(startOfDay(day)).toEqual(new Date(2026, 11, 18));
    expect(endOfDay(day)).toEqual(new Date(2026, 11, 19));
  });
});

describe('MIN_DATE', () => {
  it('se puede consultar desde el 1 de enero de 2015', () => {
    expect(MIN_DATE).toEqual(new Date(2015, 0, 1));
  });
});

describe('colorDot', () => {
  it('reconoce el color por el nombre del DMS', () => {
    expect(colorDot('ROJO METAL')).toBe('#ef4444');
    expect(colorDot('Blanco Niebla')).toBe('#f8fafc');
    expect(colorDot('GRIS TIBURÓN')).toBe('#94a3b8');
  });

  it('si no lo reconoce o falta, gris claro', () => {
    expect(colorDot('TURQUESA')).toBe('#cbd5e1');
    expect(colorDot(null)).toBe('#cbd5e1');
  });
});

describe('placeOf', () => {
  it('une lo que haya', () => {
    expect(placeOf(row({ boxName: 'Box 1' }))).toBe('DEMOS CHEVROLET · AV 68 · Box 1');
    expect(placeOf(row({ warehouseName: null, boxName: null }))).toBe('AV 68');
  });
});
