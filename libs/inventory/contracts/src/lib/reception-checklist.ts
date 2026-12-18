// Checklist de ingreso: lo que trae el vehículo al llegar. La lista es la misma para todos los vehículos y vive aquí.

/** Ítems de sí/no (11). «Llaves» va aparte porque lleva la cantidad de copias. */
export const CHECKLIST_GROUPS = [
    {
        key: 'documents',
        label: 'Documentación y llaves',
        items: [
            { key: 'userManual', label: 'Manual de usuario' },
            { key: 'warrantyBook', label: 'Libro de garantía' },
            { key: 'batteryTicket', label: 'Ticket batería' },
        ],
    },
    {
        key: 'tools',
        label: 'Herramienta y seguridad',
        items: [
            { key: 'jack', label: 'Gata' },
            { key: 'jackHandle', label: 'Palanca de gata' },
            { key: 'wheelWrench', label: 'Llave de rueda' },
            { key: 'spareTire', label: 'Llanta de repuesto' },
            { key: 'warningTriangle', label: 'Triángulo de seguridad' },
            { key: 'towPin', label: 'Pin de remolque' },
        ],
    },
    {
        key: 'equipment',
        label: 'Equipamiento y accesorios',
        items: [
            { key: 'wipers', label: 'Plumillas' },
            { key: 'floorMats', label: 'Pisos originales' },
        ],
    },
] as const;

export type ChecklistItemKey = (typeof CHECKLIST_GROUPS)[number]['items'][number]['key'];

/** Las claves válidas de los ítems sí/no. */
export const CHECKLIST_ITEM_KEYS: readonly ChecklistItemKey[] = CHECKLIST_GROUPS.flatMap((group) => group.items.map((item) => item.key));

/** Cuántos puntos tiene el checklist: los 11 de sí/no más «Llaves». */
export const CHECKLIST_TOTAL = CHECKLIST_ITEM_KEYS.length + 1;

/** Versión de la lista. Si cambian los ítems, sube: los ingresos viejos conservan la que tenían. */
export const CHECKLIST_VERSION = 1;

/** Máximo de copias de llaves que se acepta. */
export const MAX_KEY_COPIES = 20;

/** Lo que se guarda (JSON) en la recepción. Un ítem sin contestar simplemente no aparece en `items`. */
export interface ReceptionChecklist {
    version: number;
    /** Sí/no por ítem; falta la clave si no se contestó. */
    items: Partial<Record<ChecklistItemKey, boolean>>;
    /** Copias de llaves que trae; null si no se contó. */
    keyCopies: number | null;
    /** Otros accesorios, en texto libre. */
    otherAccessories: string | null;
}
