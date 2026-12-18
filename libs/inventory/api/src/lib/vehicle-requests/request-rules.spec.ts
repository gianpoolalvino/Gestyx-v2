import type { RequestStatus } from '@gestyx/contracts-inventory';
import { alertOf, canMove, checkVehicleForRequest, dueAtOf, planStatusChange, requestStatusOf } from './request-rules';

const it$ = (...statuses: RequestStatus[]) => statuses.map((status, i) => ({ id: `i${i + 1}`, status }));

describe('canMove', () => {
    it('solo avanza al paso siguiente', () => {
        expect(canMove('sent', 'received')).toBe(true);
        expect(canMove('received', 'processing')).toBe(true);
        expect(canMove('processing', 'dispatched')).toBe(true);
        expect(canMove('dispatched', 'delivered')).toBe(true);
        expect(canMove('sent', 'processing')).toBe(false);
        expect(canMove('received', 'sent')).toBe(false);
        expect(canMove('sent', 'sent')).toBe(false);
    });
    it('rechazar solo antes de despachar', () => {
        for (const from of ['sent', 'received', 'processing'] as const) expect(canMove(from, 'rejected')).toBe(true);
        for (const from of ['dispatched', 'delivered', 'rejected'] as const) expect(canMove(from, 'rejected')).toBe(false);
    });
    it('de un estado final no se sale', () => {
        expect(canMove('delivered', 'sent')).toBe(false);
        expect(canMove('rejected', 'received')).toBe(false);
    });
});

describe('requestStatusOf', () => {
    it('es el del vehículo más atrasado entre los abiertos', () => {
        expect(requestStatusOf(it$('processing', 'sent', 'dispatched'))).toBe('sent');
        expect(requestStatusOf(it$('dispatched', 'processing'))).toBe('processing');
    });
    it('ignora los ya terminados mientras haya abiertos', () => {
        expect(requestStatusOf(it$('delivered', 'rejected', 'received'))).toBe('received');
    });
    it('todos terminados: recepcionada si llegó alguno, rechazada si ninguno', () => {
        expect(requestStatusOf(it$('delivered', 'rejected'))).toBe('delivered');
        expect(requestStatusOf(it$('rejected', 'rejected'))).toBe('rejected');
    });
    it('sin vehículos es «enviada»', () => {
        expect(requestStatusOf([])).toBe('sent');
    });
});

describe('planStatusChange', () => {
    it('sin ids mueve todos los que pueden', () => {
        expect(planStatusChange(it$('sent', 'received', 'sent'), 'received', undefined, null)).toEqual({ ok: true, itemIds: ['i1', 'i3'] });
    });
    it('sin ids y ninguno puede → nada que cambiar', () => {
        expect(planStatusChange(it$('processing'), 'received', undefined, null)).toEqual({ ok: false, problem: 'nothing_to_change' });
    });
    it('con ids, todos deben poder moverse; si no, no se toca ninguno', () => {
        expect(planStatusChange(it$('sent', 'received'), 'received', ['i1'], null)).toEqual({ ok: true, itemIds: ['i1'] });
        expect(planStatusChange(it$('sent', 'received'), 'received', ['i1', 'i2'], null)).toEqual({ ok: false, problem: 'cannot_move' });
    });
    it('un id que no es de la solicitud se rechaza; ids repetidos cuentan una vez; lista vacía no es válida', () => {
        expect(planStatusChange(it$('sent'), 'received', ['otro'], null)).toEqual({ ok: false, problem: 'item_not_in_request' });
        expect(planStatusChange(it$('sent'), 'received', ['i1', 'i1'], null)).toEqual({ ok: true, itemIds: ['i1'] });
        expect(planStatusChange(it$('sent'), 'received', [], null)).toEqual({ ok: false, problem: 'nothing_to_change' });
    });
    it('rechazar exige motivo', () => {
        expect(planStatusChange(it$('sent'), 'rejected', undefined, null)).toEqual({ ok: false, problem: 'reject_reason_required' });
        expect(planStatusChange(it$('sent', 'dispatched'), 'rejected', undefined, 'No hay stock')).toEqual({ ok: true, itemIds: ['i1'] });
    });
});

describe('alertOf', () => {
    const terms = { dueDays: 5, firstAlertDays: 3, finalAlertDays: 4 }; // Entrega
    const created = new Date('2026-12-01T10:00:00Z');
    const after = (days: number) => new Date(created.getTime() + days * 86400000 + 1000);
    it('avisa según los días transcurridos', () => {
        expect(alertOf('sent', created, terms, after(2))).toBe('none');
        expect(alertOf('sent', created, terms, after(3))).toBe('first');
        expect(alertOf('processing', created, terms, after(4))).toBe('final');
        expect(alertOf('received', created, terms, after(5))).toBe('overdue');
        expect(alertOf('received', created, terms, after(30))).toBe('overdue');
    });
    it('una solicitud terminada no se atrasa', () => {
        expect(alertOf('delivered', created, terms, after(30))).toBe('none');
        expect(alertOf('rejected', created, terms, after(30))).toBe('none');
    });
    it('un plazo con aviso en 0 avisa desde el primer día', () => {
        expect(alertOf('sent', created, { dueDays: 3, firstAlertDays: 0, finalAlertDays: 1 }, after(0))).toBe('first');
    });
});

describe('dueAtOf', () => {
    it('suma los días del plazo', () => {
        expect(dueAtOf(new Date('2026-12-01T10:00:00Z'), 5).toISOString()).toBe('2026-12-06T10:00:00.000Z');
    });
});

describe('checkVehicleForRequest', () => {
    const v = (over = {}) => ({ locationId: 'l1', hasOpenReception: false, openRequestNumber: null, ...over });
    it('un vehículo normal se puede pedir a otra ubicación', () => {
        expect(checkVehicleForRequest(v(), 'l2')).toBeNull();
        expect(checkVehicleForRequest(v({ locationId: null }), 'l2')).toBeNull();
    });
    it('no si su ingreso sigue abierto, si ya tiene otra solicitud abierta o si ya está en el destino', () => {
        expect(checkVehicleForRequest(v({ hasOpenReception: true }), 'l2')).toBe('reception_open');
        expect(checkVehicleForRequest(v({ openRequestNumber: 7 }), 'l2')).toBe('already_requested');
        expect(checkVehicleForRequest(v(), 'l1')).toBe('already_at_destination');
    });
});
