/**
 * Normaliza el número de una guía: sin espacios y en mayúsculas (`t001 - 004582` → `T001-004582`).
 * Se guarda así para que la misma guía no se registre dos veces por escribirla distinto.
 * Devuelve una cadena vacía si no se escribió nada (la guía es opcional).
 */
export function normalizeDeliveryNoteNumber(raw: string | null | undefined): string {
    return (raw ?? '').replace(/\s+/g, '').toUpperCase();
}
