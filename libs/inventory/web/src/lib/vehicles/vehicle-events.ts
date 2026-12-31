import type { Box, Location, VehicleEvent, VehicleEventType } from '@gestyx/contracts-inventory';

export const EVENT_LABELS: Record<VehicleEventType, string> = {
  received: 'Ingresó al inventario',
  box_changed: 'Cambio de box',
  reception_edited: 'Se corrigió el ingreso',
  transfer_sent: 'Traslado enviado',
  transfer_received: 'Traslado recibido',
};

/** «TENJO · B-01 → AMERICAS»: de dónde a dónde fue, con nombres. Vacío si el evento no mueve nada. */
export function movementText(event: VehicleEvent, locations: readonly Location[], boxes: readonly Box[]): string {
  const place = (locationId: string | null, boxId: string | null) =>
    [locations.find((l) => l.id === locationId)?.name, boxes.find((b) => b.id === boxId)?.name].filter(Boolean).join(' · ');
  const from = place(event.fromLocationId, event.fromBoxId);
  const to = place(event.toLocationId, event.toBoxId);
  return from && to ? `${from} → ${to}` : to || from;
}
