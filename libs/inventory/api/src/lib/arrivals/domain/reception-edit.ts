import { CHECKLIST_ITEM_KEYS, ReceptionChecklist } from '@gestyx/contracts-inventory';

/** Lo que se puede corregir de una recepción ya registrada. `undefined` = no se toca; `null` = se borra. */
export interface ReceptionPatch {
    mileage?: number | null;
    notes?: string | null;
    checklist?: ReceptionChecklist | null;
}

/** Cómo está hoy la recepción (solo lo corregible). */
export interface EditableValues {
    mileage: number | null;
    notes: string | null;
    checklist: ReceptionChecklist | null;
}

export interface ReceptionEditPlan {
    /** Solo lo que de verdad cambia (valores iguales a los actuales se descartan). */
    changes: ReceptionPatch;
    /** Qué se corrigió, en palabras: «kilometraje (9 → 12)», «observaciones», «checklist». Vacío = no hay nada que guardar. */
    changedFields: string[];
}

/** Dos checklists iguales: se comparan por contenido, no por el orden de las claves (la base de datos las reordena). */
export function sameChecklist(a: ReceptionChecklist | null, b: ReceptionChecklist | null): boolean {
    if (a === null || b === null) {
        return a === b;
    }
    return (
        a.keyCopies === b.keyCopies &&
        a.otherAccessories === b.otherAccessories &&
        CHECKLIST_ITEM_KEYS.every((key) => a.items[key] === b.items[key])
    );
}

/** Deja una observación lista: sin espacios de más, y vacía = sin observación. */
export function cleanNotes(notes: string | null | undefined): string | null | undefined {
    return notes === undefined ? undefined : notes?.trim() || null;
}

/**
 * Decide qué cambia de verdad al corregir una recepción. Lo que ya es igual no cuenta: corregir con los mismos
 * valores no escribe nada ni deja rastro en el diario.
 */
export function planReceptionEdit(current: EditableValues, patch: ReceptionPatch): ReceptionEditPlan {
    const changes: ReceptionPatch = {};
    const changedFields: string[] = [];

    if (patch.mileage !== undefined && patch.mileage !== current.mileage) {
        changes.mileage = patch.mileage;
        changedFields.push(`kilometraje (${current.mileage ?? 'sin dato'} → ${patch.mileage ?? 'sin dato'})`);
    }
    const notes = cleanNotes(patch.notes);
    if (notes !== undefined && notes !== current.notes) {
        changes.notes = notes;
        changedFields.push('observaciones');
    }
    if (patch.checklist !== undefined && !sameChecklist(patch.checklist, current.checklist)) {
        changes.checklist = patch.checklist;
        changedFields.push('checklist');
    }
    return { changes, changedFields };
}

/** El texto que queda en el diario del vehículo. */
export function editNote(changedFields: string[]): string {
    return `Corregido: ${changedFields.join(', ')}`;
}
