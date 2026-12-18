import { Component, computed, inject, signal } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { firstValueFrom } from 'rxjs';
import type { Box, Vehicle } from '@gestyx/contracts-inventory';
import { receptionErrorMessage } from '../reception/reception-copy';
import { VinScanner } from '../reception/vin-scanner';
import { canSearchVin, cleanVinText, splitVin } from '../reception/vin-input';
import { InventoryApi } from '../warehouses/inventory-api';
import { BOX_COPY } from './box-move-copy';

/** Cuántos vehículos se muestran como máximo al buscar: si hay más, hay que escribir más caracteres. */
const MAX_RESULTS = 8;

/**
 * Cambio de box: se busca (o se escanea) un vehículo, se elige el box de destino entre los de SU ubicación y se confirma.
 * El servidor valida que el box sea de la ubicación del vehículo y anota el cambio en el diario (`box_changed`).
 */
@Component({
  selector: 'gx-box-move-page',
  imports: [ButtonModule, MessageModule, VinScanner],
  templateUrl: './box-move-page.html',
})
export class BoxMovePage {
  private readonly api = inject(InventoryApi);

  protected readonly copy = BOX_COPY;
  protected readonly splitVin = splitVin;

  readonly query = signal('');
  readonly scanning = signal(false);
  readonly searching = signal(false);
  readonly results = signal<Vehicle[]>([]);
  /** Un aviso de la búsqueda (muy corto, no se encontró, varios resultados…). */
  readonly notice = signal<string | null>(null);

  readonly vehicle = signal<Vehicle | null>(null);
  readonly boxes = signal<Box[]>([]);
  readonly loadingBoxes = signal(false);
  readonly boxesError = signal<string | null>(null);
  /** El destino elegido: `undefined` = todavía no eligió; `null` = «sin box»; si no, el id del box. */
  readonly choice = signal<string | null | undefined>(undefined);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly done = signal<{ vin: string; vehicleId: string; message: string } | null>(null);

  private readonly locationNames = signal<Map<string, string>>(new Map());
  private searchToken = 0;

  constructor() {
    // El nombre de la ubicación es solo informativo: si falla, no se muestra y ya.
    this.api.locations().subscribe({ next: (locations) => this.locationNames.set(new Map(locations.map((l) => [l.id, l.name]))), error: () => undefined });
  }

  readonly locationName = computed(() => {
    const locationId = this.vehicle()?.locationId;
    return locationId ? (this.locationNames().get(locationId) ?? null) : null;
  });
  readonly currentBoxName = computed(() => this.boxName(this.vehicle()?.boxId ?? null));
  /** Solo los boxes activos; el actual se muestra pero no se puede elegir. */
  readonly availableBoxes = computed(() => this.boxes().filter((box) => box.isActive));
  readonly canConfirm = computed(() => {
    const vehicle = this.vehicle();
    const choice = this.choice();
    return !!vehicle && !this.saving() && choice !== undefined && choice !== vehicle.boxId;
  });
  readonly confirmLabel = computed(() => {
    const choice = this.choice();
    if (choice === undefined) {
      return this.copy.pickDestination;
    }
    return choice === null ? this.copy.moveToNone : this.copy.move(this.boxName(choice));
  });

  boxName(boxId: string | null): string {
    if (boxId === null) {
      return this.copy.noBox;
    }
    return this.boxes().find((box) => box.id === boxId)?.name ?? this.copy.noBox;
  }

  onScanned(text: string): void {
    this.scanning.set(false);
    this.query.set(cleanVinText(text));
    void this.search();
  }

  async search(): Promise<void> {
    const text = cleanVinText(this.query());
    this.notice.set(null);
    this.results.set([]);
    if (!canSearchVin(text)) {
      this.notice.set(this.copy.tooShort);
      return;
    }
    const token = ++this.searchToken;
    this.searching.set(true);
    try {
      const found = await firstValueFrom(this.api.vehicles({ search: text, limit: MAX_RESULTS }));
      if (token !== this.searchToken) {
        return; // llegó tarde: ya se hizo otra búsqueda
      }
      if (found.length === 0) {
        this.notice.set(this.copy.notFound);
      } else if (found.length === 1) {
        await this.pick(found[0]);
      } else {
        this.results.set(found);
        this.notice.set(this.copy.pickOne(found.length));
      }
    } catch {
      if (token === this.searchToken) {
        this.notice.set(this.copy.searchFailed);
      }
    } finally {
      if (token === this.searchToken) {
        this.searching.set(false);
      }
    }
  }

  /** Elige un vehículo y trae los boxes de su ubicación. */
  async pick(vehicle: Vehicle): Promise<void> {
    this.vehicle.set(vehicle);
    this.results.set([]);
    this.notice.set(null);
    this.error.set(null);
    this.done.set(null);
    this.choice.set(undefined);
    this.boxes.set([]);
    await this.loadBoxes();
  }

  async loadBoxes(): Promise<void> {
    const vehicle = this.vehicle();
    if (!vehicle?.locationId) {
      return; // la pantalla ya explica que no tiene ubicación
    }
    this.loadingBoxes.set(true);
    this.boxesError.set(null);
    try {
      const boxes = await firstValueFrom(this.api.boxes(vehicle.locationId));
      if (this.vehicle()?.id === vehicle.id) {
        this.boxes.set(boxes);
      }
    } catch {
      this.boxesError.set(this.copy.boxesFailed);
    } finally {
      this.loadingBoxes.set(false);
    }
  }

  choose(boxId: string | null): void {
    if (boxId === this.vehicle()?.boxId) {
      return; // el actual no se elige
    }
    this.choice.set(boxId);
    this.error.set(null);
  }

  async confirm(): Promise<void> {
    const vehicle = this.vehicle();
    const choice = this.choice();
    if (!vehicle || choice === undefined || !this.canConfirm()) {
      return;
    }
    const from = this.currentBoxName();
    this.saving.set(true);
    this.error.set(null);
    try {
      const updated = await firstValueFrom(this.api.assignBox(vehicle.id, choice));
      this.vehicle.set(updated);
      this.choice.set(undefined);
      this.done.set({ vin: updated.vin, vehicleId: updated.id, message: this.copy.moved(updated.vin, from, this.boxName(updated.boxId)) });
    } catch (error) {
      this.error.set(receptionErrorMessage(error));
    } finally {
      this.saving.set(false);
    }
  }

  /** Vuelve a la búsqueda para mover otro vehículo. */
  reset(): void {
    this.vehicle.set(null);
    this.boxes.set([]);
    this.choice.set(undefined);
    this.error.set(null);
    this.done.set(null);
    this.results.set([]);
    this.notice.set(null);
    this.query.set('');
  }
}
