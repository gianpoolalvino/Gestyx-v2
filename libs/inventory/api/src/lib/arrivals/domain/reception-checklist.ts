import { CHECKLIST_ITEM_KEYS, CHECKLIST_VERSION, MAX_KEY_COPIES, ReceptionChecklist } from '@gestyx/contracts-inventory';

/** Lo que llega del cliente, sin confiar en su forma. */
export type RawChecklist = { items?: unknown; keyCopies?: unknown; otherAccessories?: unknown } | null | undefined;

const MAX_OTHER_LENGTH = 300;

/**
 * Deja el checklist listo para guardar, o devuelve `'invalid'` si no cumple la lista (claves que no existen,
 * valores que no son sí/no, copias fuera de rango). Un checklist sin ninguna respuesta se guarda como null.
 */
export function normalizeChecklist(raw: RawChecklist): ReceptionChecklist | null | 'invalid' {
    if (raw === null || raw === undefined) {
        return null;
    }
    if (typeof raw !== 'object') {
        return 'invalid';
    }
    const items: ReceptionChecklist['items'] = {};
    const given = raw.items ?? {};
    if (typeof given !== 'object' || given === null || Array.isArray(given)) {
        return 'invalid';
    }
    for (const [key, value] of Object.entries(given)) {
        if (!(CHECKLIST_ITEM_KEYS as readonly string[]).includes(key) || typeof value !== 'boolean') {
            return 'invalid';
        }
        items[key as keyof typeof items] = value;
    }
    let keyCopies: number | null = null;
    if (raw.keyCopies !== null && raw.keyCopies !== undefined) {
        if (typeof raw.keyCopies !== 'number' || !Number.isInteger(raw.keyCopies) || raw.keyCopies < 0 || raw.keyCopies > MAX_KEY_COPIES) {
            return 'invalid';
        }
        keyCopies = raw.keyCopies;
    }
    let otherAccessories: string | null = null;
    if (raw.otherAccessories !== null && raw.otherAccessories !== undefined) {
        if (typeof raw.otherAccessories !== 'string' || raw.otherAccessories.length > MAX_OTHER_LENGTH) {
            return 'invalid';
        }
        otherAccessories = raw.otherAccessories.trim() || null;
    }
    if (Object.keys(items).length === 0 && keyCopies === null && otherAccessories === null) {
        return null;
    }
    return { version: CHECKLIST_VERSION, items, keyCopies, otherAccessories };
}
