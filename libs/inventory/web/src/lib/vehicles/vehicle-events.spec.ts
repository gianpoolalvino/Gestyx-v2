import type { Box, Location, VehicleEvent } from '@gestyx/contracts-inventory';
import { movementText } from './vehicle-events';

const locations = [{ id: 'l1', name: 'TENJO' }, { id: 'l2', name: 'AMERICAS' }] as Location[];
const boxes = [{ id: 'b1', name: 'B-01' }] as Box[];
const event = (over: Partial<VehicleEvent>) => ({ fromLocationId: null, toLocationId: null, fromBoxId: null, toBoxId: null, ...over }) as VehicleEvent;

describe('movementText', () => {
  it('muestra origen y destino con nombres', () => {
    expect(movementText(event({ fromLocationId: 'l1', fromBoxId: 'b1', toLocationId: 'l2' }), locations, boxes)).toBe('TENJO · B-01 → AMERICAS');
  });

  it('muestra solo el destino si no hay origen, y nada si no hubo movimiento', () => {
    expect(movementText(event({ toLocationId: 'l2' }), locations, boxes)).toBe('AMERICAS');
    expect(movementText(event({}), locations, boxes)).toBe('');
  });
});
