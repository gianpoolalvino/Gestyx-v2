import { HttpErrorResponse } from '@angular/common/http';
import { COPY, receptionErrorMessage } from './reception-copy';

describe('receptionErrorMessage', () => {
  it('sin conexión: pide revisar la conexión', () => {
    expect(receptionErrorMessage(new HttpErrorResponse({ status: 0 }))).toBe(COPY.errors.network);
  });

  it('muestra tal cual el mensaje de la API, que ya está pensado para personas', () => {
    const error = new HttpErrorResponse({ status: 422, error: { message: 'Gestyx aún no tiene la bodega del vehículo: sincroniza las bodegas primero' } });
    expect(receptionErrorMessage(error)).toBe('Gestyx aún no tiene la bodega del vehículo: sincroniza las bodegas primero');
  });

  it('un error sin mensaje, o que no es de red, da el genérico', () => {
    expect(receptionErrorMessage(new HttpErrorResponse({ status: 500, error: {} }))).toBe(COPY.errors.generic);
    expect(receptionErrorMessage(new Error('x'))).toBe(COPY.errors.generic);
  });
});

describe('COPY', () => {
  it('concuerda el singular y el plural', () => {
    expect(COPY.batchCount(1)).toBe('1 vehículo registrado');
    expect(COPY.batchCount(3)).toBe('3 vehículos registrados');
    expect(COPY.doneText(1)).toContain('El vehículo');
    expect(COPY.doneText(2)).toContain('2 vehículos');
  });
});
