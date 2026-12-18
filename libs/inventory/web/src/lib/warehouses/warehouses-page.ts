import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { DialogModule } from 'primeng/dialog';
import { MessageModule } from 'primeng/message';
import { TableModule } from 'primeng/table';
import { firstValueFrom } from 'rxjs';
import type { Box, Location, SyncRunSummary, Warehouse } from '@gestyx/contracts-inventory';
import { InventoryApi } from './inventory-api';

/** Mensaje claro según la causa que devuelve la API cuando falla el DMS. */
const SYNC_ERROR_TEXT: Record<string, string> = {
  login: 'El DMS rechazó el usuario o la contraseña.',
  connection: 'No se pudo conectar con el servidor del DMS.',
  timeout: 'El DMS tardó demasiado en responder.',
};

const normalize = (text: string) =>
  text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

@Component({
  selector: 'gx-warehouses-page',
  imports: [TableModule, ButtonModule, DialogModule, MessageModule, IconFieldModule, InputIconModule, InputTextModule],
  templateUrl: './warehouses-page.html',
})
export class WarehousesPage implements OnInit {
  private readonly api = inject(InventoryApi);

  readonly warehouses = signal<Warehouse[]>([]);
  /** Todas las ubicaciones (son pocas): permite contar por bodega y buscar sin pedir nada más. */
  readonly locations = signal<Location[]>([]);
  /** Todos los box (son pocos): permite contar por ubicación sin pedir nada más. */
  readonly boxes = signal<Box[]>([]);
  readonly selected = signal<Warehouse | null>(null);
  /** Paso visible en celular: primero las bodegas; al elegir una, sus ubicaciones (en pantallas grandes se ven las dos). */
  readonly mobileTab = signal<'locations' | 'warehouses'>('warehouses');
  /** Pantalla de celular (< 768 px): el diálogo de box sube desde abajo. */
  readonly isMobile = signal(false);
  /** Última ejecución de cada sincronización, para el resumen del encabezado. */
  readonly latestSyncs = signal<SyncRunSummary[]>([]);

  readonly warehouseSearch = signal('');
  readonly locationSearch = signal('');

  readonly loading = signal(false);
  readonly syncing = signal(false);
  /** Qué botón está trabajando, para mostrar el progreso solo en ese. */
  readonly syncScope = signal<'all' | 'one' | null>(null);
  readonly error = signal<string | null>(null);
  readonly success = signal<string | null>(null);

  /** Cantidad de box por id de ubicación. */
  readonly boxCountByLocation = computed(() => {
    const counts = new Map<string, number>();
    for (const b of this.boxes()) {
      counts.set(b.locationId, (counts.get(b.locationId) ?? 0) + 1);
    }
    return counts;
  });

  // --- Diálogo de box de una ubicación ---
  /** Ubicación cuyo diálogo de box está abierto (null = cerrado). */
  readonly boxLocation = signal<Location | null>(null);
  readonly boxSearch = signal('');
  /** Formulario «Nuevo box» abierto en el diálogo. */
  readonly creatingBox = signal(false);
  readonly newBoxName = signal('');
  readonly savingBox = signal(false);
  private readonly boxNameInput = viewChild<ElementRef<HTMLInputElement>>('boxNameInput');
  readonly boxError = signal<string | null>(null);

  readonly locationBoxes = computed(() => {
    const location = this.boxLocation();
    const term = normalize(this.boxSearch().trim());
    if (!location) {
      return [];
    }
    return this.boxes()
      .filter((b) => b.locationId === location.id)
      .filter((b) => !term || normalize(b.name).includes(term))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  });

  readonly canSaveBox = computed(() => this.newBoxName().trim() !== '' && !this.savingBox());

  /** Cantidad de ubicaciones por id de bodega. */
  readonly countByWarehouse = computed(() => {
    const counts = new Map<string, number>();
    for (const l of this.locations()) {
      counts.set(l.warehouseId, (counts.get(l.warehouseId) ?? 0) + 1);
    }
    return counts;
  });

  readonly filteredWarehouses = computed(() => {
    const term = normalize(this.warehouseSearch().trim());
    return this.warehouses().filter(
      (w) => !term || normalize(`${w.dmsId} ${w.name}`).includes(term),
    );
  });

  readonly selectedLocations = computed(() => {
    const warehouse = this.selected();
    const term = normalize(this.locationSearch().trim());
    if (!warehouse) {
      return [];
    }
    return this.locations()
      .filter((l) => l.warehouseId === warehouse.id)
      .filter((l) => !this.onlyActive() || l.isActive)
      .filter((l) => !term || normalize(`${l.dmsCode} ${l.name}`).includes(term));
  });

  /** Solo ubicaciones activas (interruptor «Todas / Activas» de la tabla de ubicaciones). */
  readonly onlyActive = signal(false);

  /** Ubicaciones de la bodega elegida sin el filtro «Activas» (para el contador de «Todas»). */
  readonly selectedAllCount = computed(
    () => this.locations().filter((l) => l.warehouseId === this.selected()?.id).length,
  );

  /** Última ejecución terminada de bodegas/ubicaciones: alimenta la etiqueta «Sincronizado · 12 min». */
  readonly lastSync = computed(() => {
    const runs = this.latestSyncs()
      .filter((r) => r.resource !== 'vehicle-arrivals' && r.finishedAt)
      .sort((a, b) => (b.finishedAt as string).localeCompare(a.finishedAt as string));
    return runs[0] ?? null;
  });

  readonly lastSyncText = computed(() => {
    const run = this.lastSync();
    if (!run) return 'Sin sincronizar';
    const ago = this.timeAgo(run.finishedAt as string).replace('hace ', '');
    return run.status === 'success' ? `Sincronizado · ${ago}` : `Última sincronización falló · ${ago}`;
  });

  /** Cuándo se actualizaron por última vez las ubicaciones de la bodega elegida. */
  readonly selectedSyncedAt = computed(() => {
    const warehouse = this.selected();
    const dates = this.locations()
      .filter((l) => l.warehouseId === warehouse?.id && l.syncedAt)
      .map((l) => l.syncedAt as string);
    return dates.length ? [...dates].sort()[dates.length - 1] : null;
  });

  ngOnInit(): void {
    const query = window.matchMedia?.('(max-width: 767px)');
    if (query) {
      this.isMobile.set(query.matches);
      query.addEventListener?.('change', (e) => this.isMobile.set(e.matches));
    }
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const [warehouses, locations, boxes, latest] = await Promise.all([
        firstValueFrom(this.api.warehouses()),
        firstValueFrom(this.api.locations()),
        firstValueFrom(this.api.boxes()),
        firstValueFrom(this.api.latestSyncs()),
      ]);
      this.boxes.set(boxes);
      this.warehouses.set(warehouses);
      this.locations.set(locations);
      this.latestSyncs.set(latest);
      const current = this.selected();
      this.selected.set(
        warehouses.find((w) => w.id === current?.id) ??
          warehouses.find((w) => (this.countByWarehouse().get(w.id) ?? 0) > 0) ??
          null,
      );
    } catch {
      this.error.set('No se pudieron cargar los datos.');
    } finally {
      this.loading.set(false);
    }
  }

  select(warehouse: Warehouse): void {
    this.selected.set(warehouse);
    this.mobileTab.set('locations');
    this.locationSearch.set('');
    this.success.set(null);
  }

  openBoxes(location: Location): void {
    this.boxLocation.set(location);
    this.boxSearch.set('');
    this.cancelNewBox();
  }

  closeBoxes(): void {
    this.boxLocation.set(null);
    this.cancelNewBox();
  }

  /** Primer «Box N» que aún no existe en la ubicación abierta (para sugerir el siguiente nombre). */
  suggestBoxName(): string {
    const taken = new Set(this.allBoxNames());
    let n = 1;
    while (taken.has(`Box ${n}`)) n++;
    return `Box ${n}`;
  }

  private allBoxNames(): string[] {
    const location = this.boxLocation();
    return this.boxes().filter((b) => b.locationId === location?.id).map((b) => b.name);
  }

  /** Abre el formulario de un box con el nombre ya sugerido y el cursor listo para escribir. */
  startNewBox(): void {
    this.boxError.set(null);
    this.newBoxName.set(this.suggestBoxName());
    this.creatingBox.set(true);
    setTimeout(() => {
      const input = this.boxNameInput()?.nativeElement;
      input?.focus();
      input?.select();
    });
  }

  cancelNewBox(): void {
    this.creatingBox.set(false);
    this.newBoxName.set('');
    this.boxError.set(null);
  }

  /** Guarda el box y deja el formulario abierto con el siguiente nombre, para crear varios seguidos con Enter. */
  async saveNewBox(): Promise<void> {
    const location = this.boxLocation();
    if (!location || !this.canSaveBox()) {
      return;
    }
    this.savingBox.set(true);
    try {
      const box = await firstValueFrom(
        this.api.createBox({ locationId: location.id, name: this.newBoxName().trim() }),
      );
      this.boxes.update((all) => [...all, box]);
      this.boxError.set(null);
      this.newBoxName.set(this.suggestBoxName());
      setTimeout(() => this.boxNameInput()?.nativeElement.select());
    } catch (e) {
      this.boxError.set(
        e instanceof HttpErrorResponse && e.status === 409
          ? 'Ya existe un box con ese nombre en esta ubicación.'
          : 'No se pudo crear el box.',
      );
    } finally {
      this.savingBox.set(false);
    }
  }

  /** Activa o desactiva un box (no se borran: pueden tener vehículos asignados). */
  async toggleBox(box: Box): Promise<void> {
    try {
      const updated = await firstValueFrom(this.api.updateBox(box.id, { isActive: !box.isActive }));
      this.boxes.update((all) => all.map((b) => (b.id === updated.id ? updated : b)));
    } catch {
      this.boxError.set('No se pudo cambiar el estado del box.');
    }
  }

  /** Trae del DMS primero las bodegas y luego las ubicaciones (dependen de las bodegas). */
  async sync(): Promise<void> {
    this.syncing.set(true);
    this.syncScope.set('all');
    this.error.set(null);
    this.success.set(null);
    try {
      const w = await firstValueFrom(this.api.syncWarehouses());
      const l = await firstValueFrom(this.api.syncLocations());
      this.success.set(
        `Sincronizado: ${w.total} bodegas (${w.created} nuevas) y ${l.total} ubicaciones (${l.created} nuevas).`,
      );
      await this.load();
    } catch (e) {
      this.error.set(this.describeSyncError(e));
    } finally {
      this.syncing.set(false);
      this.syncScope.set(null);
    }
  }

  /** Sincroniza solo las ubicaciones de la bodega elegida (sin tocar las demás bodegas). */
  async syncSelected(): Promise<void> {
    const warehouse = this.selected();
    if (!warehouse) {
      return;
    }
    this.syncing.set(true);
    this.syncScope.set('one');
    this.error.set(null);
    this.success.set(null);
    try {
      const l = await firstValueFrom(this.api.syncLocations(warehouse.id));
      this.success.set(
        `Bodega ${warehouse.dmsId}: ${l.total} ubicaciones leídas (${l.created} nuevas, ${l.updated} actualizadas).`,
      );
      await this.load();
    } catch (e) {
      this.error.set(this.describeSyncError(e));
    } finally {
      this.syncing.set(false);
      this.syncScope.set(null);
    }
  }

  /** Nombre legible de lo que se sincronizó. */
  resourceLabel(resource: string): string {
    return { warehouses: 'Bodegas', locations: 'Ubicaciones', 'vehicle-arrivals': 'Llegadas de vehículos' }[resource] ?? resource;
  }

  clearSuccess(): void {
    this.success.set(null);
  }

  clearError(): void {
    this.error.set(null);
  }

  /** «hace 5 min», «hace 2 h» o la fecha si es antigua. */
  timeAgo(iso: string): string {
    const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (minutes < 1) return 'hace un momento';
    if (minutes < 60) return `hace ${minutes} min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `hace ${hours} h`;
    return `hace ${Math.floor(hours / 24)} d`;
  }

  private describeSyncError(error: unknown): string {
    if (error instanceof HttpErrorResponse && error.status === 409) {
      return 'Ya hay una sincronización en curso. Espera a que termine e inténtalo de nuevo.';
    }
    if (error instanceof HttpErrorResponse && error.status === 502) {
      const kind = (error.error as { kind?: string } | null)?.kind ?? '';
      return `No se pudo sincronizar con el DMS. ${SYNC_ERROR_TEXT[kind] ?? ''}`.trim();
    }
    return 'La sincronización falló.';
  }
}
