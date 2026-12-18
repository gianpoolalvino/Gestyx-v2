import type { RequestAlert, RequestStatus } from '@gestyx/contracts-inventory';

/** Los pasos normales, en orden. «Rechazada» es aparte: se sale del flujo. */
export const REQUEST_FLOW: readonly RequestStatus[] = ['sent', 'received', 'processing', 'dispatched', 'delivered'];
const FINAL: readonly RequestStatus[] = ['delivered', 'rejected'];
const REJECTABLE: readonly RequestStatus[] = ['sent', 'received', 'processing'];
const DAY_MS = 24 * 60 * 60 * 1000;

export const isFinal = (status: RequestStatus): boolean => FINAL.includes(status);

/** ¿Puede un vehículo pasar de `from` a `to`? Solo al paso siguiente, o a rechazado antes de despacharse. */
export function canMove(from: RequestStatus, to: RequestStatus): boolean {
    if (to === 'rejected') {
        return REJECTABLE.includes(from);
    }
    const index = REQUEST_FLOW.indexOf(from);
    return index >= 0 && REQUEST_FLOW[index + 1] === to;
}

/**
 * El estado de la solicitud sale de sus vehículos: el del que va más atrasado entre los que siguen abiertos.
 * Si ya todos terminaron: «recepcionada» si llegó al menos uno, y «rechazada» si se rechazaron todos.
 */
export function requestStatusOf(items: readonly { status: RequestStatus }[]): RequestStatus {
    const open = items.filter((item) => !isFinal(item.status));
    if (open.length === 0) {
        if (items.length === 0) {
            return 'sent';
        }
        return items.some((item) => item.status === 'delivered') ? 'delivered' : 'rejected';
    }
    return open.map((item) => item.status).sort((a, b) => REQUEST_FLOW.indexOf(a) - REQUEST_FLOW.indexOf(b))[0];
}

export type StatusChangeProblem = 'reject_reason_required' | 'item_not_in_request' | 'cannot_move' | 'nothing_to_change';

export type StatusChangePlan = { ok: true; itemIds: string[] } | { ok: false; problem: StatusChangeProblem };

/**
 * Decide qué vehículos cambian de estado. Si se indican `itemIds`, todos deben poder moverse (si no, no se toca ninguno);
 * si no se indican, se mueven todos los que pueden y debe haber al menos uno. Rechazar pide siempre un motivo.
 */
export function planStatusChange(
    items: readonly { id: string; status: RequestStatus }[],
    to: RequestStatus,
    itemIds: readonly string[] | undefined,
    notes: string | null,
): StatusChangePlan {
    if (to === 'rejected' && !notes) {
        return { ok: false, problem: 'reject_reason_required' };
    }
    if (itemIds) {
        const unique = [...new Set(itemIds)];
        if (unique.length === 0) {
            return { ok: false, problem: 'nothing_to_change' };
        }
        const chosen = unique.flatMap((id) => items.filter((item) => item.id === id));
        if (chosen.length !== unique.length) {
            return { ok: false, problem: 'item_not_in_request' };
        }
        if (chosen.some((item) => !canMove(item.status, to))) {
            return { ok: false, problem: 'cannot_move' };
        }
        return { ok: true, itemIds: unique };
    }
    const movable = items.filter((item) => canMove(item.status, to)).map((item) => item.id);
    return movable.length > 0 ? { ok: true, itemIds: movable } : { ok: false, problem: 'nothing_to_change' };
}

/** Fecha límite: el día de creación más los días del plazo del tipo. */
export function dueAtOf(createdAt: Date, dueDays: number): Date {
    return new Date(createdAt.getTime() + dueDays * DAY_MS);
}

/** Cómo va de atraso una solicitud: solo cuenta mientras siga abierta. Los días son de calendario. */
export function alertOf(
    status: RequestStatus,
    createdAt: Date,
    terms: { dueDays: number; firstAlertDays: number; finalAlertDays: number },
    now: Date = new Date(),
): RequestAlert {
    if (isFinal(status)) {
        return 'none';
    }
    const days = Math.floor((now.getTime() - createdAt.getTime()) / DAY_MS);
    if (days >= terms.dueDays) {
        return 'overdue';
    }
    if (days >= terms.finalAlertDays) {
        return 'final';
    }
    return days >= terms.firstAlertDays ? 'first' : 'none';
}

export type VehicleProblem = 'reception_open' | 'already_at_destination' | 'already_requested';

/** ¿Se puede pedir este vehículo para esa ubicación? Devuelve el motivo si no. */
export function checkVehicleForRequest(vehicle: { locationId: string | null; hasOpenReception: boolean; openRequestNumber: number | null }, destinationLocationId: string): VehicleProblem | null {
    if (vehicle.hasOpenReception) {
        return 'reception_open';
    }
    if (vehicle.openRequestNumber !== null) {
        return 'already_requested';
    }
    return vehicle.locationId === destinationLocationId ? 'already_at_destination' : null;
}
