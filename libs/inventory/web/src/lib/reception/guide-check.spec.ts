import { editDistance, extractVins, suggestFixes } from './guide-check';

describe('extractVins', () => {
  it('saca los VIN de un texto leído de una guía, sin repetir', () => {
    const text = `GUIA DE REMISION T001-004582
      Placa F2X-931  Motor 2NZFE12345
      1 LZWADAGA6VB050617 CHEVROLET GROOVE
      2 lzwadaga2vb052977 GROOVE RS
      3 LZWADAGA6VB050617 (repetido)`;
    expect(extractVins(text)).toEqual(['LZWADAGA6VB050617', 'LZWADAGA2VB052977']);
  });

  it('corrige las confusiones del OCR (O→0, I→1)', () => {
    expect(extractVins('LZWADAGA6VBO5O617')).toEqual(['LZWADAGA6VB050617']);
  });

  it('no toma por VIN una palabra larga ni un número de guía', () => {
    expect(extractVins('TRANSPORTISTAS ASOCIADOS')).toEqual([]);
    expect(extractVins('T001004582001234567')).toEqual([]);
    expect(extractVins('')).toEqual([]);
  });

  it('acepta VIN de 16 y 18 caracteres (el DMS los trae a veces)', () => {
    expect(extractVins('SEEDJAC000000007 SEEDSUZU0000000006')).toEqual(['SEEDJAC000000007', 'SEEDSUZU0000000006']);
  });
});

describe('editDistance', () => {
  it('cuenta los cambios mínimos', () => {
    expect(editDistance('ABC', 'ABC')).toBe(0);
    expect(editDistance('ABC', 'ABD')).toBe(1);
    expect(editDistance('ABC', 'ABCD')).toBe(1);
    expect(editDistance('KITTEN', 'SITTING')).toBe(3);
    expect(editDistance('', 'AB')).toBe(2);
  });
});

describe('suggestFixes', () => {
  it('propone el VIN de la tanda al que se parece uno mal leído', () => {
    expect(suggestFixes(['LZWADAGA6VB05061Z'], ['LZWADAGA6VB050617'])).toEqual([{ read: 'LZWADAGA6VB05061Z', expected: 'LZWADAGA6VB050617' }]);
  });

  it('no propone nada si no se parece (es un VIN de otro vehículo)', () => {
    expect(suggestFixes(['KNADA817GVT149115'], ['LZWADAGA6VB050617'])).toEqual([]);
  });

  it('un VIN de la tanda se propone una sola vez', () => {
    const result = suggestFixes(['LZWADAGA6VB05061Z', 'LZWADAGA6VB05061Y'], ['LZWADAGA6VB050617']);
    expect(result).toHaveLength(1);
  });
});
