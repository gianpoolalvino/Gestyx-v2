import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { firstValueFrom } from 'rxjs';
import type { ReceptionListItem, ReceptionSummary } from '@gestyx/contracts-inventory';
import { InventoryApi } from '../warehouses/inventory-api';
import { LIST_COPY } from './reception-copy';
import {
  EMPTY_FILTERS,
  ListFilters,
  MIN_DATE,
  STATUS_LABELS,
  StatusFilter,
  brandsOf,
  colorDot,
  endOfDay,
  filterReceptions,
  startOfDay,
  timeAgo,
} from './reception-view';
import { splitVin } from './vin-input';

/** La ruta de la pantalla completa para registrar un ingreso. */
export const NEW_ENTRY_PATH = '/inventario/ingreso/nuevo';

/** La ruta de un ingreso (se le agrega el id de la recepción). */
export const RECEPTION_DETAIL_PATH = '/inventario/ingreso';

/** Cuántos ingresos como máximo se piden a la API por consulta. Si llegan tantos, puede haber más. */
export const LIST_LIMIT = 500;

/** Una etiqueta de filtro activo. `value` dice cuál de varias (una marca, una bodega) se quita. */
export interface Chip {
  key: 'date' | 'status' | 'search' | 'brand' | 'warehouse';
  label: string;
  value?: string;
}

/**
 * Ingreso de vehículos: resumen, filtros y la lista de lo recibido, en cualquier tamaño de pantalla (en celular la tabla
 * muestra menos columnas y los filtros se abren con un botón). «Nuevo ingreso» lleva al registro por pasos, en una
 * pantalla completa (`NewEntryPage`).
 */
@Component({
  selector: 'gx-receptions-list',
  imports: [
    FormsModule,
    ButtonModule,
    DatePickerModule,
    IconFieldModule,
    InputIconModule,
    InputTextModule,
    MessageModule,
    MultiSelectModule,
    SelectModule,
    TableModule,
    TooltipModule,
  ],
  templateUrl: './receptions-list.html',
})
export class ReceptionsList implements OnInit {
  private readonly api = inject(InventoryApi);
  private readonly router = inject(Router);
  protected readonly copy = LIST_COPY;
  protected readonly limit = LIST_LIMIT;
  protected readonly splitVin = splitVin;
  protected readonly colorDot = colorDot;
  /** No se pueden elegir días futuros ni anteriores a 2015. */
  protected readonly maxDate = new Date();
  protected readonly minDate = MIN_DATE;
  protected readonly statusOptions: { label: string; value: StatusFilter }[] = [
    { label: STATUS_LABELS.in_progress, value: 'in_progress' },
    { label: STATUS_LABELS.completed, value: 'completed' },
  ];

  readonly rows = signal<ReceptionListItem[]>([]);
  readonly summary = signal<ReceptionSummary | null>(null);
  readonly loading = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly updatedAt = signal<Date | null>(null);
  readonly copiedVin = signal<string | null>(null);
  /** En pantallas chicas los filtros (menos la búsqueda) se esconden detrás de un botón. */
  readonly filtersOpen = signal(false);

  readonly filters = signal<ListFilters>({ ...EMPTY_FILTERS });
  /** El rango que se pide a la API; por defecto, hoy. */
  readonly range = signal<Date[] | null>([startOfDay(new Date())]);

  readonly visible = computed(() => filterReceptions(this.rows(), this.filters()));
  readonly brands = computed(() => brandsOf(this.rows()));
  readonly warehouses = computed(() => {
    const seen = new Map<string, string>();
    for (const row of this.rows()) {
      if (row.warehouseId && row.warehouseName) {
        seen.set(row.warehouseId, row.warehouseName);
      }
    }
    return [...seen].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  });
  /** Llegaron tantos como el tope: puede haber más que no se están viendo. */
  readonly limitReached = computed(() => this.rows().length >= LIST_LIMIT);

  readonly isToday = computed(() => {
    const [from, to] = this.range() ?? [];
    const today = startOfDay(new Date()).getTime();
    return !!from && from.getTime() === today && (!to || to.getTime() === today);
  });

  /** Los filtros puestos, uno por valor, para mostrarlos como etiquetas que se pueden quitar. */
  readonly chips = computed<Chip[]>(() => {
    const filters = this.filters();
    const chips: Chip[] = [];
    if (!this.isToday()) {
      chips.push({ key: 'date', label: `Fechas: ${this.rangeLabel()}` });
    }
    if (filters.status !== 'all') {
      chips.push({ key: 'status', label: `Estado: ${STATUS_LABELS[filters.status]}` });
    }
    for (const brand of filters.brands) {
      chips.push({ key: 'brand', label: `Marca: ${brand}`, value: brand });
    }
    for (const id of filters.warehouseIds) {
      const name = this.warehouses().find((w) => w.id === id)?.name ?? '';
      chips.push({ key: 'warehouse', label: `Bodega: ${name}`, value: id });
    }
    if (filters.search.trim()) {
      chips.push({ key: 'search', label: `Búsqueda: ${filters.search.trim()}` });
    }
    return chips;
  });

  ngOnInit(): void {
    void this.reload();
  }

  async reload(): Promise<void> {
    const [from, to] = this.range() ?? [];
    if (!from) {
      return;
    }
    this.loading.set(true);
    this.loadError.set(null);
    try {
      const [rows, summary] = await Promise.all([
        firstValueFrom(this.api.receptionsBetween(startOfDay(from), endOfDay(to ?? from), LIST_LIMIT)),
        firstValueFrom(this.api.receptionSummary(startOfDay(new Date()))),
      ]);
      this.rows.set(rows);
      this.summary.set(summary);
      this.updatedAt.set(new Date());
    } catch {
      this.loadError.set(LIST_COPY.loadError);
    } finally {
      this.loading.set(false);
    }
  }

  setFilter<K extends keyof ListFilters>(key: K, value: ListFilters[K]): void {
    this.filters.update((current) => ({ ...current, [key]: value }));
  }

  /** El selector de fechas: con el rango completo (o un solo día) se vuelve a pedir la lista. */
  onRange(range: Date[] | null): void {
    if (!range || range.length === 0 || !range[0]) {
      this.range.set([startOfDay(new Date())]);
    } else {
      this.range.set(range[1] ? [startOfDay(range[0]), startOfDay(range[1])] : [startOfDay(range[0])]);
      if (!range[1]) {
        return; // falta elegir el final; con un solo clic todavía no se recarga
      }
    }
    void this.reload();
  }

  goToday(): void {
    this.range.set([startOfDay(new Date())]);
    void this.reload();
  }

  removeChip(chip: Chip): void {
    const filters = this.filters();
    switch (chip.key) {
      case 'date':
        this.goToday();
        break;
      case 'search':
        this.setFilter('search', '');
        break;
      case 'status':
        this.setFilter('status', 'all');
        break;
      case 'brand':
        this.setFilter('brands', filters.brands.filter((brand) => brand !== chip.value));
        break;
      case 'warehouse':
        this.setFilter('warehouseIds', filters.warehouseIds.filter((id) => id !== chip.value));
        break;
    }
  }

  resetAll(): void {
    this.filters.set({ ...EMPTY_FILTERS });
    if (!this.isToday()) {
      this.goToday();
    }
  }

  rangeLabel(): string {
    const [from, to] = this.range() ?? [];
    const format = (date: Date) => date.toLocaleDateString('es', { day: '2-digit', month: '2-digit', year: 'numeric' });
    if (!from) {
      return '';
    }
    return !to || to.getTime() === from.getTime() ? format(from) : `${format(from)} – ${format(to)}`;
  }

  /** El registro es una pantalla completa por pasos. */
  openNew(): void {
    void this.router.navigate([NEW_ENTRY_PATH]);
  }

  /** El ojito de la fila: abre la pantalla del ingreso. */
  view(row: ReceptionListItem): void {
    void this.router.navigate([RECEPTION_DETAIL_PATH, row.id]);
  }

  protected ago(iso: string): string {
    return timeAgo(iso);
  }

  protected time(iso: string): string {
    return new Date(iso).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  }

  protected day(iso: string): string {
    return new Date(iso).toLocaleDateString('es', { day: '2-digit', month: '2-digit' });
  }

  protected updatedLabel(): string {
    const at = this.updatedAt();
    return at ? LIST_COPY.updatedAt(at.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', hour12: false })) : '';
  }

  /** Copia el VIN y lo avisa un momento en la misma fila. */
  async copyVinText(vin: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(vin);
      this.copiedVin.set(vin);
      setTimeout(() => this.copiedVin.set(null), 1500);
    } catch {
      // Sin permiso del portapapeles no se avisa nada: el VIN sigue visible para copiarlo a mano.
    }
  }
}
