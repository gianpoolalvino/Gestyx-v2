import { canSearchVin, cleanCode, cleanVinText, splitVin } from './vin-input';

describe('vin-input', () => {
  it('limpia lo escrito o escaneado: sin espacios y en mayúsculas', () => {
    expect(cleanVinText(' lzwadaga9pf 012813\n')).toBe('LZWADAGA9PF012813');
  });

  it('el mismo limpiado sirve para el número de guía', () => {
    expect(cleanCode(' t001 - 004582 ')).toBe('T001-004582');
  });

  it('se puede buscar desde 6 caracteres (los últimos 6 del VIN)', () => {
    expect(canSearchVin('01281')).toBe(false);
    expect(canSearchVin('012813')).toBe(true);
    expect(canSearchVin('  0128  ')).toBe(false);
  });

  it('separa los últimos 6 para resaltarlos', () => {
    expect(splitVin('LZWADAGA9PF012813')).toEqual({ head: 'LZWADAGA9PF', tail: '012813' });
  });

  it('un VIN corto no falla', () => {
    expect(splitVin('ABC')).toEqual({ head: '', tail: 'ABC' });
  });
});
