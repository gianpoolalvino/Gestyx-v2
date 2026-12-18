/** Los plazos de un tipo de solicitud, en días. */
export interface RequestTypeTerms {
    dueDays: number;
    firstAlertDays: number;
    finalAlertDays: number;
}

export const MAX_TERM_DAYS = 365;

/**
 * Comprueba que los plazos tengan sentido: `1 ≤ plazo ≤ 365` y `0 ≤ primer aviso ≤ aviso final ≤ plazo`
 * (no tiene sentido avisar de un atraso después de que la solicitud ya venció). Devuelve el motivo, o null si están bien.
 */
export function checkRequestTypeTerms(terms: RequestTypeTerms): string | null {
    const { dueDays, firstAlertDays, finalAlertDays } = terms;
    if (![dueDays, firstAlertDays, finalAlertDays].every(Number.isInteger)) {
        return 'Los plazos deben ser números enteros de días';
    }
    if (dueDays < 1 || dueDays > MAX_TERM_DAYS) {
        return `El plazo debe estar entre 1 y ${MAX_TERM_DAYS} días`;
    }
    if (firstAlertDays < 0 || finalAlertDays < 0) {
        return 'Los avisos no pueden ser negativos';
    }
    if (firstAlertDays > finalAlertDays) {
        return 'El primer aviso no puede ser después del aviso final';
    }
    if (finalAlertDays > dueDays) {
        return 'El aviso final no puede ser después del plazo';
    }
    return null;
}
