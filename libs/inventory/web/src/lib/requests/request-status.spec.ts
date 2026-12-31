import type { RequestStatus, VehicleRequestItem } from '@gestyx/contracts-inventory';
import { bulkSteps, canReject, formatDay, nextStep } from './request-status';

const item = (status: RequestStatus) => ({ status }) as VehicleRequestItem;

describe('request-status', () => {
  it('avanza solo al paso siguiente y no sigue tras los estados finales', () => {
    expect(nextStep('sent')?.to).toBe('received');
    expect(nextStep('dispatched')?.to).toBe('delivered');
    expect(nextStep('delivered')).toBeNull();
    expect(nextStep('rejected')).toBeNull();
  });

  it('solo deja rechazar antes de despachar', () => {
    expect(canReject('processing')).toBe(true);
    expect(canReject('dispatched')).toBe(false);
  });

  it('agrupa los pasos de toda la solicitud con su cantidad', () => {
    expect(bulkSteps([item('sent'), item('sent'), item('processing'), item('delivered')]).map((s) => [s.to, s.count])).toEqual([
      ['received', 2],
      ['dispatched', 1],
    ]);
  });

  it('muestra la fecha pedida sin cambiar de día', () => {
    expect(formatDay('2026-12-31')).toBe('31/12/2026');
  });
});
