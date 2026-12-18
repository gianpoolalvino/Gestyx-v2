import type { ArrivalReviewReason, ArrivalStatus } from '@gestyx/contracts-inventory';
import { hasValidVinLength } from './vin';

// Los tipos viven en el contrato (los usa también la pantalla); el dominio los reutiliza.
export type { ArrivalReviewReason, ArrivalStatus };

/**
 * Todos los estados del buzón (también sirve para validar lo que llega por la API):
 * - pending: datos válidos, esperando que alguien registre la recepción.
 * - needs_review: hay algo dudoso (ver reviewReason) y no se puede registrar todavía.
 * - registered: ya se registró la recepción.
 * - discarded: alguien decidió ignorarlo.
 */
export const ARRIVAL_STATUSES: readonly ArrivalStatus[] = ['pending', 'needs_review', 'registered', 'discarded'];

/** Solo se pueden actualizar los datos mientras el vehículo siga en el buzón; después quedan congelados. */
export function canRefreshData(status: ArrivalStatus): boolean {
    return status === 'pending' || status === 'needs_review';
}

/** Con qué estado entra un vehículo nuevo al buzón, y por qué. */
export interface ReviewVerdict {
    status: 'pending' | 'needs_review';
    reviewReason: ArrivalReviewReason | null;
}

export function reviewVerdict(vin: string): ReviewVerdict {
    return hasValidVinLength(vin)
        ? { status: 'pending', reviewReason: null }
        : { status: 'needs_review', reviewReason: 'invalid_vin_length' };
}

/** Los estados desde los que se puede recibir un vehículo. */
export const RECEIVABLE_STATUSES = ['pending', 'needs_review'] as const;

/**
 * Se puede recibir un arrival `pending` o `needs_review`. Un VIN que no cumple la regla (de más o de menos
 * caracteres) igual puede entrar: queda con su observación (`review_reason`) en el arrival.
 */
export function canReceive(status: ArrivalStatus): boolean {
    return (RECEIVABLE_STATUSES as readonly ArrivalStatus[]).includes(status);
}
