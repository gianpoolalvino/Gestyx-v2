import { CHECKLIST_ITEM_KEYS, CHECKLIST_TOTAL, CHECKLIST_VERSION, MAX_KEY_COPIES } from '@gestyx/contracts-inventory';
import type { Arrival, ChecklistItemKey, ReceptionChecklist, VehiclePhotoKey } from '@gestyx/contracts-inventory';

/** El archivo de la guía que se eligió (foto o PDF). Solo se muestra en pantalla: aún no se sube a ningún sitio. */
export interface GuideFile {
  name: string;
  /** Dirección temporal que crea el navegador para mostrar el archivo. */
  url: string;
  isPdf: boolean;
}

/** El checklist mientras se llena: sí/no por ítem (falta la clave si no se contestó) y texto tal como se escribe. */
export interface ChecklistDraft {
  items: Partial<Record<ChecklistItemKey, boolean>>;
  keyCopies: string;
  otherAccessories: string;
}

/** Lo que se va llenando de un vehículo antes de guardarlo. */
export interface Draft {
  locationId: string;
  boxId: string;
  mileage: string;
  notes: string;
  checklist: ChecklistDraft;
  /** Fotos elegidas por posición. Solo se ven en pantalla: aún no hay dónde guardarlas. */
  photos: Partial<Record<VehiclePhotoKey, GuideFile>>;
  /** Fotos extra (daños, accesorios faltantes, tablero): también solo en pantalla por ahora. */
  detailPhotos: GuideFile[];
}

export type ItemState = 'pending' | 'saved';

/** Un vehículo de la tanda: pendiente (se está llenando) o guardado (ya es una recepción abierta). */
export interface EntryItem {
  /** Id del arrival; si se retomó un ingreso ya guardado, el id de su recepción. */
  key: string;
  vin: string;
  /** Marca y modelo, para mostrar. */
  label: string;
  /** null si se retomó un ingreso que ya estaba guardado (no hace falta volver a llenarlo). */
  arrival: Arrival | null;
  state: ItemState;
  draft: Draft;
  receptionId: string | null;
  /** Dónde quedó (ubicación y box), cuando ya se guardó. */
  place: string;
}

export function label(brand: string | null, model: string | null): string {
  return [brand, model].filter(Boolean).join(' ') || 'Vehículo';
}

export const emptyChecklist = (): ChecklistDraft => ({ items: {}, keyCopies: '', otherAccessories: '' });

/** El borrador de un vehículo nuevo en la tanda: el kilometraje que dijo el DMS y lo demás vacío. */
export function newDraft(arrival: Arrival): Draft {
  return { locationId: '', boxId: '', mileage: arrival.mileage?.toString() ?? '', notes: '', checklist: emptyChecklist(), photos: {}, detailPhotos: [] };
}

/** Las copias de llaves deben ser un entero de 0 al máximo (vacío vale: no se contó). */
export function isKeyCopiesInvalid(text: string): boolean {
  const trimmed = text.trim();
  return trimmed !== '' && (!/^\d+$/.test(trimmed) || Number(trimmed) > MAX_KEY_COPIES);
}

/** Cuántos puntos llegaron: los de la lista marcados y «Llaves» si se contó al menos una copia, de `CHECKLIST_TOTAL`. */
export function arrivedCount(checklist: ChecklistDraft): number {
  const arrived = CHECKLIST_ITEM_KEYS.filter((key) => checklist.items[key] === true).length;
  const copies = checklist.keyCopies.trim();
  return arrived + (copies !== '' && !isKeyCopiesInvalid(copies) && Number(copies) > 0 ? 1 : 0);
}

export const checklistTotal = CHECKLIST_TOTAL;

/** Todos los puntos de la lista marcados como llegados (las copias de llaves se cuentan aparte). */
export function allArrivedItems(): ChecklistDraft['items'] {
  return Object.fromEntries(CHECKLIST_ITEM_KEYS.map((key) => [key, true])) as ChecklistDraft['items'];
}

/**
 * Lo que se manda al servidor; null si no se tocó nada (el checklist es opcional).
 * Si se marcó algo o se contaron llaves, lo que quedó sin marcar se manda como «no llegó» (false).
 */
export function toChecklistPayload(checklist: ChecklistDraft): ReceptionChecklist | null {
  const copies = checklist.keyCopies.trim();
  const other = checklist.otherAccessories.trim();
  const touched = CHECKLIST_ITEM_KEYS.some((key) => checklist.items[key] === true) || (copies !== '' && !isKeyCopiesInvalid(copies));
  if (!touched && !other) {
    return null;
  }
  const items = touched ? Object.fromEntries(CHECKLIST_ITEM_KEYS.map((key) => [key, checklist.items[key] === true])) : {};
  return { version: CHECKLIST_VERSION, items, keyCopies: copies === '' ? null : Number(copies), otherAccessories: other || null };
}

export function isMileageInvalid(text: string): boolean {
  const trimmed = text.trim();
  return trimmed !== '' && !/^\d+$/.test(trimmed);
}

/** El siguiente vehículo pendiente después del actual (o el primero si no hay actual); null si ya no queda ninguno. */
export function nextPendingKey(items: readonly EntryItem[], currentKey: string | null): string | null {
  const start = currentKey ? items.findIndex((item) => item.key === currentKey) + 1 : 0;
  const after = items.slice(start).find((item) => item.state === 'pending');
  return (after ?? items.find((item) => item.state === 'pending'))?.key ?? null;
}

/** «2/3»: el lugar del vehículo en la tanda y cuántos hay. */
export function positionOf(items: readonly EntryItem[], key: string | null): { position: number; total: number } {
  return { position: Math.max(items.findIndex((item) => item.key === key) + 1, 1), total: items.length };
}

/** Cuántos quedan por guardar. */
export function pendingCount(items: readonly EntryItem[]): number {
  return items.filter((item) => item.state === 'pending').length;
}
