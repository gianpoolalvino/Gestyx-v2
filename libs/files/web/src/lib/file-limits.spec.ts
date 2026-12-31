import { fileSizeAlert } from './file-limits';

const file = (mb: number, type: string) => new File([new Uint8Array(mb * 1024 * 1024)], 'foto', { type });

describe('fileSizeAlert', () => {
  it('avisa si una imagen pasa de 2 MB', () => {
    expect(fileSizeAlert(file(2, 'image/jpeg'))).toBeNull();
    expect(fileSizeAlert(file(5, 'image/jpeg'))).toBe('«foto» pesa 5 MB. El peso máximo es de 2 MB.');
  });

  it('a los PDF les permite hasta 5 MB', () => {
    expect(fileSizeAlert(file(5, 'application/pdf'))).toBeNull();
    expect(fileSizeAlert(file(6, 'application/pdf'))).not.toBeNull();
  });
});
