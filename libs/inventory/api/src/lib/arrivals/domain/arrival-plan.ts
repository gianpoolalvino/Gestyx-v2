import { ArrivalData } from './arrival-data';
import { fingerprint } from './arrival-fingerprint';
import { ArrivalReviewReason, ArrivalStatus, canRefreshData, reviewVerdict } from './arrival-status';
import { normalizeVin } from './vin';

/** Lo mínimo que hace falta saber de un arrival que ya está en el buzón. */
export interface ExistingArrival {
    id: string;
    status: ArrivalStatus;
    payloadHash: string;
}

/** Qué hay que hacer en el buzón con un vehículo que acaba de mostrar el DMS. */
export type ArrivalChange =
    /** No estaba en el buzón: se crea. */
    | { kind: 'create'; data: ArrivalData; payloadHash: string; status: 'pending' | 'needs_review'; reviewReason: ArrivalReviewReason | null }
    /** Estaba, sigue editable y el DMS cambió algo: se actualizan sus datos. */
    | { kind: 'update'; id: string; data: ArrivalData; payloadHash: string }
    /** Estaba y no hay nada que cambiar (o ya está congelado): solo se anota que el DMS lo volvió a mostrar. */
    | { kind: 'seen'; id: string };

/** Decide qué hacer con un vehículo del DMS, según lo que ya haya en el buzón. No toca la base de datos. */
export function planArrival(incoming: ArrivalData, existing: ExistingArrival | null): ArrivalChange {
    const data: ArrivalData = { ...incoming, vin: normalizeVin(incoming.vin) };
    const payloadHash = fingerprint(data);

    if (!existing) {
        return { kind: 'create', data, payloadHash, ...reviewVerdict(data.vin) };
    }
    if (canRefreshData(existing.status) && existing.payloadHash !== payloadHash) {
        return { kind: 'update', id: existing.id, data, payloadHash };
    }
    return { kind: 'seen', id: existing.id };
}
