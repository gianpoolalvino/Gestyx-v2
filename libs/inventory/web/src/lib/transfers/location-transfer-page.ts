import { Component, computed, inject, signal } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { firstValueFrom } from 'rxjs';
import type { Box, Location, TransferStatus, Vehicle, VehicleTransfer } from '@gestyx/contracts-inventory';
import { receptionErrorMessage } from '../reception/reception-copy';
import { formatWhen, timeAgo } from '../reception/reception-view';
import { splitVin } from '../reception/vin-input';
import { InventoryApi } from '../warehouses/inventory-api';
import { TRANSFER_COPY } from './transfer-copy';
import { VehicleFinder } from './vehicle-finder';

export type TransferTab = 'send' | 'pending' | 'history';
export type HistoryStatus = TransferStatus | 'all';

/** Cuántos traslados trae el historial como máximo: los más recientes. */
export const HISTORY_LIMIT = 200;

/** Desde cuántos días sin confirmar un traslado se resalta como atrasado. */
export const OLD_AFTER_DAYS = 2;

/** Cuántos días lleva enviado un traslado. */
export function daysSince(iso: string, now: Date = new Date()): number {
  return Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000);
}

/** Texto opcional del formulario listo para mandar: recortado, y vacío = nada. */
function textOrNull(value: string): string | null {
  return value.trim() || null;
}

/**
 * Traslado entre ubicaciones de la misma bodega, en dos pasos. «Enviar»: se busca el vehículo, se elige la ubicación de
 * destino (y un box, si se quiere) y queda allí, pendiente de que el destino confirme. «Por recibir»: el destino ve lo que
 * viene hacia él y confirma que llegó.
 */
@Component({
  selector: 'gx-location-transfer-page',
  imports: [ButtonModule, MessageModule, VehicleFinder],
  templateUrl: './location-transfer-page.html',
})
export class LocationTransferPage {
  private readonly api = inject(InventoryApi);

  protected readonly copy = TRANSFER_COPY;
  protected readonly splitVin = splitVin;
  protected readonly timeAgo = timeAgo;
  protected readonly when = formatWhen;
  protected readonly historyLimit = HISTORY_LIMIT;
  protected readonly daysSince = daysSince;
  protected readonly oldAfterDays = OLD_AFTER_DAYS;

  readonly tab = signal<TransferTab>('send');
  readonly locations = signal<Location[]>([]);

  // Enviar
  readonly vehicle = signal<Vehicle | null>(null);
  readonly destinationId = signal('');
  readonly destinationBoxes = signal<Box[]>([]);
  readonly loadingBoxes = signal(false);
  readonly toBoxId = signal<string | null>(null);
  readonly showTransport = signal(false);
  readonly carrier = signal('');
  readonly driver = signal('');
  readonly truckPlate = signal('');
  readonly notes = signal('');
  readonly sending = signal(false);
  readonly sendError = signal<string | null>(null);
  readonly sent = signal<string | null>(null);

  // Por recibir
  readonly pending = signal<VehicleTransfer[]>([]);
  readonly loadingPending = signal(false);
  readonly pendingError = signal<string | null>(null);
  readonly filterLocationId = signal('');
  readonly filterSearch = signal('');
  readonly receivingId = signal<string | null>(null);
  readonly receiveNotes = signal('');
  readonly receiving = signal(false);
  readonly receiveError = signal<string | null>(null);
  readonly received = signal<string | null>(null);

  // Historial
  readonly history = signal<VehicleTransfer[]>([]);
  readonly loadingHistory = signal(false);
  readonly historyError = signal<string | null>(null);
  readonly historyStatus = signal<HistoryStatus>('all');
  readonly historyLocationId = signal('');
  readonly historySearch = signal('');

  private pendingToken = 0;
  private historyToken = 0;

  constructor() {
    // Los nombres y las ubicaciones del filtro y del destino; si falla, el destino queda vacío y se puede reintentar al elegir otro vehículo.
    this.api.locations().subscribe({ next: (locations) => this.locations.set(locations), error: () => undefined });
    void this.loadPending();
  }

  private readonly locationNames = computed(() => new Map(this.locations().map((location) => [location.id, location.name])));
  readonly currentLocationName = computed(() => this.locationNames().get(this.vehicle()?.locationId ?? '') ?? '—');
  /** Las ubicaciones activas de la MISMA bodega del vehículo, menos donde ya está. */
  readonly destinations = computed(() => {
    const vehicle = this.vehicle();
    if (!vehicle?.locationId || !vehicle.warehouseId) {
      return [];
    }
    return this.locations()
      .filter((location) => location.warehouseId === vehicle.warehouseId && location.id !== vehicle.locationId && location.isActive)
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  });
  readonly destinationName = computed(() => this.locationNames().get(this.destinationId()) ?? '');
  readonly activeDestinationBoxes = computed(() => this.destinationBoxes().filter((box) => box.isActive));
  readonly canSend = computed(() => !!this.vehicle() && !!this.destinationId() && !this.sending());
  readonly sendLabel = computed(() => (this.destinationId() ? this.copy.send(this.destinationName()) : this.copy.pickDestination));
  readonly pendingCount = computed(() => this.pending().length);

  setTab(tab: TransferTab): void {
    this.tab.set(tab);
    if (tab === 'pending') {
      void this.loadPending();
    }
    if (tab === 'history') {
      void this.loadHistory();
    }
  }

  // ---- Enviar ----

  onPicked(vehicle: Vehicle): void {
    this.resetForm();
    this.vehicle.set(vehicle);
  }

  async onDestination(locationId: string): Promise<void> {
    this.destinationId.set(locationId);
    this.toBoxId.set(null);
    this.destinationBoxes.set([]);
    this.sendError.set(null);
    if (!locationId) {
      return;
    }
    this.loadingBoxes.set(true);
    try {
      const boxes = await firstValueFrom(this.api.boxes(locationId));
      if (this.destinationId() === locationId) {
        this.destinationBoxes.set(boxes);
      }
    } catch {
      // Los boxes son opcionales: sin ellos se puede enviar igual (llega sin box).
    } finally {
      this.loadingBoxes.set(false);
    }
  }

  chooseBox(boxId: string | null): void {
    this.toBoxId.set(boxId);
  }

  async send(): Promise<void> {
    const vehicle = this.vehicle();
    if (!vehicle || !this.canSend()) {
      return;
    }
    const place = this.destinationName();
    this.sending.set(true);
    this.sendError.set(null);
    try {
      const transfer = await firstValueFrom(
        this.api.sendTransfer({
          vehicleId: vehicle.id,
          toLocationId: this.destinationId(),
          toBoxId: this.toBoxId(),
          carrier: textOrNull(this.carrier()),
          driver: textOrNull(this.driver()),
          truckPlate: textOrNull(this.truckPlate()),
          notes: textOrNull(this.notes()),
        }),
      );
      this.sent.set(this.copy.sent(transfer.vin, place));
      void this.loadPending();
    } catch (error) {
      this.sendError.set(receptionErrorMessage(error));
    } finally {
      this.sending.set(false);
    }
  }

  /** Vuelve a la búsqueda para enviar otro vehículo. */
  resetForm(): void {
    this.vehicle.set(null);
    this.destinationId.set('');
    this.destinationBoxes.set([]);
    this.toBoxId.set(null);
    this.showTransport.set(false);
    this.carrier.set('');
    this.driver.set('');
    this.truckPlate.set('');
    this.notes.set('');
    this.sendError.set(null);
    this.sent.set(null);
  }

  // ---- Historial ----

  async loadHistory(): Promise<void> {
    const token = ++this.historyToken;
    this.loadingHistory.set(true);
    this.historyError.set(null);
    try {
      const list = await firstValueFrom(
        this.api.transfers({
          status: this.historyStatus(),
          locationId: this.historyLocationId() || undefined,
          search: this.historySearch().trim() || undefined,
          limit: HISTORY_LIMIT,
        }),
      );
      if (token === this.historyToken) {
        this.history.set(list);
      }
    } catch {
      if (token === this.historyToken) {
        this.historyError.set(this.copy.loadFailed);
      }
    } finally {
      if (token === this.historyToken) {
        this.loadingHistory.set(false);
      }
    }
  }

  setHistoryStatus(status: HistoryStatus): void {
    this.historyStatus.set(status);
    void this.loadHistory();
  }

  setHistoryLocation(locationId: string): void {
    this.historyLocationId.set(locationId);
    void this.loadHistory();
  }

  /** El nombre del estado y su color, para la etiqueta de cada traslado. */
  statusBadge(status: TransferStatus): { label: string; classes: string } {
    switch (status) {
      case 'received':
        return { label: this.copy.statusReceived, classes: 'bg-brand-teal/15 text-brand-teal' };
      case 'superseded':
        return { label: this.copy.statusSuperseded, classes: 'bg-surface-200 text-muted-color dark:bg-surface-700' };
      default:
        return { label: this.copy.statusInTransit, classes: 'bg-brand-blue/15 text-brand-blue' };
    }
  }

  readonly historyFiltered = computed(() => this.historyStatus() !== 'all' || !!this.historyLocationId() || !!this.historySearch().trim());

  // ---- Por recibir ----

  async loadPending(): Promise<void> {
    const token = ++this.pendingToken;
    this.loadingPending.set(true);
    this.pendingError.set(null);
    try {
      const list = await firstValueFrom(
        this.api.transfers({ status: 'in_transit', toLocationId: this.filterLocationId() || undefined, search: this.filterSearch().trim() || undefined, limit: 200 }),
      );
      if (token === this.pendingToken) {
        this.pending.set(list);
      }
    } catch {
      if (token === this.pendingToken) {
        this.pendingError.set(this.copy.loadFailed);
      }
    } finally {
      if (token === this.pendingToken) {
        this.loadingPending.set(false);
      }
    }
  }

  setFilterLocation(locationId: string): void {
    this.filterLocationId.set(locationId);
    void this.loadPending();
  }

  startReceive(transfer: VehicleTransfer): void {
    this.receivingId.set(transfer.id);
    this.receiveNotes.set('');
    this.receiveError.set(null);
    this.received.set(null);
  }

  cancelReceive(): void {
    if (!this.receiving()) {
      this.receivingId.set(null);
    }
  }

  async confirmReceive(): Promise<void> {
    const id = this.receivingId();
    if (!id || this.receiving()) {
      return;
    }
    this.receiving.set(true);
    this.receiveError.set(null);
    try {
      const transfer = await firstValueFrom(this.api.receiveTransfer(id, { notes: textOrNull(this.receiveNotes()) }));
      this.pending.update((list) => list.filter((item) => item.id !== id));
      this.receivingId.set(null);
      this.received.set(this.copy.received(transfer.vin));
    } catch (error) {
      this.receiveError.set(receptionErrorMessage(error));
    } finally {
      this.receiving.set(false);
    }
  }
}
