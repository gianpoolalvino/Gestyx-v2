import type { RequestAlert, RequestStatus, VehicleRequestItem } from '@gestyx/contracts-inventory';

export const STATUS_LABELS: Record<RequestStatus, string> = {
  sent: 'Enviada',
  received: 'Recibida',
  processing: 'En proceso',
  dispatched: 'Despachada',
  delivered: 'Recepcionada',
  rejected: 'Rechazada',
};

export const ALERT_LABELS: Record<RequestAlert, string> = {
  none: '',
  first: 'Primer aviso',
  final: 'Aviso final',
  overdue: 'Vencida',
};

/** El paso que sigue y cómo se llama el botón. Mismas reglas que la API (`request-rules.ts`). */
const NEXT: Partial<Record<RequestStatus, { to: RequestStatus; label: string }>> = {
  sent: { to: 'received', label: 'Recibir' },
  received: { to: 'processing', label: 'Procesar' },
  processing: { to: 'dispatched', label: 'Despachar' },
  dispatched: { to: 'delivered', label: 'Recepcionar' },
};

export const nextStep = (status: RequestStatus) => NEXT[status] ?? null;

export const canReject = (status: RequestStatus) => status === 'sent' || status === 'received' || status === 'processing';

/** Los pasos que se pueden aplicar a toda la solicitud de una vez, según en qué van sus vehículos. */
export function bulkSteps(items: readonly VehicleRequestItem[]): { to: RequestStatus; label: string; count: number }[] {
  const steps = new Map<RequestStatus, { to: RequestStatus; label: string; count: number }>();
  for (const item of items) {
    const next = nextStep(item.status);
    if (next) {
      const step = steps.get(next.to) ?? { ...next, count: 0 };
      step.count += 1;
      steps.set(next.to, step);
    }
  }
  return [...steps.values()];
}

export const formatDate = (iso: string) => new Date(iso).toLocaleDateString('es', { day: '2-digit', month: '2-digit', year: 'numeric' });
export const formatDateTime = (iso: string) => new Date(iso).toLocaleString('es', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
/** `requiredDate` viene como AAAA-MM-DD: se da vuelta sin pasar por Date para que no cambie de día. */
export const formatDay = (day: string) => day.split('-').reverse().join('/');
