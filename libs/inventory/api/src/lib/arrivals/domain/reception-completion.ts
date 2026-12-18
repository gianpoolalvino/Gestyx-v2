/** Por qué no se puede cerrar una tanda de recepciones. El mensaje para la persona lo arma quien llama (la API). */
export type CompletionRejection =
    /** No se indicó ninguna recepción. */
    | 'no_receptions_selected'
    /** Alguna de las recepciones indicadas no existe. */
    | 'reception_not_found'
    /** Alguna ya estaba cerrada (por ejemplo, otra persona cerró la tanda antes). */
    | 'reception_already_completed';

/**
 * Comprueba si se pueden cerrar esas recepciones. `requestedIds` son los ids pedidos (sin repetir) y `found` lo que
 * hay en la base. Devuelve el primer motivo de rechazo, o null si se puede.
 */
export function checkCompletion(
    requestedIds: string[],
    found: { id: string; status: 'in_progress' | 'completed' }[],
): CompletionRejection | null {
    if (requestedIds.length === 0) {
        return 'no_receptions_selected';
    }
    const foundIds = new Set(found.map((reception) => reception.id));
    if (requestedIds.some((id) => !foundIds.has(id))) {
        return 'reception_not_found';
    }
    if (found.some((reception) => reception.status !== 'in_progress')) {
        return 'reception_already_completed';
    }
    return null;
}
