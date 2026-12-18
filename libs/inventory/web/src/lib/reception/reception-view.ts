import type { ReceptionListItem } from '@gestyx/contracts-inventory';

/** Lo que se puede filtrar en la lista de ingresos (la fecha se pide a la API; el resto se filtra aquí). */
export type StatusFilter = 'all' | 'in_progress' | 'completed';

export interface ListFilters {
  search: string;
  /** Varias marcas a la vez; vacío = todas. */
  brands: string[];
  /** Varias bodegas a la vez; vacío = todas. */
  warehouseIds: string[];
  status: StatusFilter;
}

export const EMPTY_FILTERS: ListFilters = { search: '', brands: [], warehouseIds: [], status: 'all' };

/** La fecha más antigua que se puede consultar. */
export const MIN_DATE = new Date(2015, 0, 1);

export const STATUS_LABELS: Record<Exclude<StatusFilter, 'all'>, string> = {
  in_progress: 'En registro',
  completed: 'Registrado',
};

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/** Deja las recepciones que cumplen todos los filtros puestos. Buscar: texto dentro del VIN, la placa o el modelo. */
export function filterReceptions(rows: readonly ReceptionListItem[], filters: ListFilters): ReceptionListItem[] {
  const text = normalize(filters.search.trim());
  return rows.filter((row) => {
    if (filters.status !== 'all' && row.status !== filters.status) {
      return false;
    }
    if (filters.brands.length > 0 && !(row.brand && filters.brands.includes(row.brand))) {
      return false;
    }
    if (filters.warehouseIds.length > 0 && !filters.warehouseIds.includes(row.warehouseId)) {
      return false;
    }
    if (text) {
      const haystack = normalize([row.vin, row.plate, row.brand, row.model].filter(Boolean).join(' '));
      return haystack.includes(text);
    }
    return true;
  });
}

/** Las marcas que aparecen en la lista, sin repetir y ordenadas. */
export function brandsOf(rows: readonly ReceptionListItem[]): string[] {
  return [...new Set(rows.map((row) => row.brand).filter((brand): brand is string => !!brand))].sort((a, b) => a.localeCompare(b, 'es'));
}

/** La fecha y hora como se muestra en todo el inventario: «18 dic 2026, 14:19». */
export function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString('es', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
}

/** «Hace 28 min», «Hace 3 h 30 min», «Hace 2 d». */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) {
    return 'Ahora';
  }
  if (minutes < 60) {
    return `Hace ${minutes} min`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    const rest = minutes % 60;
    return rest === 0 ? `Hace ${hours} h` : `Hace ${hours} h ${rest} min`;
  }
  return `Hace ${Math.floor(hours / 24)} d`;
}

/** Medianoche (hora local) del día de `date`: de ahí en adelante cuenta «hoy». */
export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** El día siguiente a `date` a medianoche: el tope (excluido) de un rango que termina en `date`. */
export function endOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
}

const COLORS: [string, string][] = [
  ['blanco', '#f8fafc'],
  ['negro', '#1e293b'],
  ['plata', '#cbd5e1'],
  ['gris', '#94a3b8'],
  ['rojo', '#ef4444'],
  ['vino', '#7f1d1d'],
  ['azul', '#3b82f6'],
  ['verde', '#22c55e'],
  ['amarillo', '#eab308'],
  ['dorado', '#ca8a04'],
  ['naranja', '#f97316'],
  ['marron', '#92400e'],
  ['cafe', '#92400e'],
  ['beige', '#d6c3a1'],
  ['morado', '#8b5cf6'],
  ['violeta', '#8b5cf6'],
];

/** El color del puntito según el nombre que trae el DMS («ROJO METAL» → rojo); gris claro si no se reconoce. */
export function colorDot(color: string | null): string {
  if (!color) {
    return '#cbd5e1';
  }
  const text = normalize(color);
  return COLORS.find(([word]) => text.includes(word))?.[1] ?? '#cbd5e1';
}

/** «Bodega · Ubicación · Box» con lo que haya. */
export function placeOf(row: Pick<ReceptionListItem, 'warehouseName' | 'locationName' | 'boxName'>): string {
  return [row.warehouseName, row.locationName, row.boxName].filter(Boolean).join(' · ');
}
