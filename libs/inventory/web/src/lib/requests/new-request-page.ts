import { Component, computed, inject, signal } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { firstValueFrom } from 'rxjs';
import type { Location, RequestType, Vehicle, VehicleRequestDetail, Warehouse } from '@gestyx/contracts-inventory';
import { receptionErrorMessage } from '../reception/reception-copy';
import { splitVin } from '../reception/vin-input';
import { VehicleFinder } from '../transfers/vehicle-finder';
import { InventoryApi } from '../warehouses/inventory-api';
import { REQUEST_COPY } from './request-copy';

/** Cuántos vehículos admite una solicitud: lo mismo que acepta la API. */
export const MAX_VEHICLES = 50;

export interface DestinationGroup {
  warehouse: Warehouse;
  locations: Location[];
}

/** La fecha de hoy como AAAA-MM-DD, con la hora del equipo de la persona. */
export function todayIso(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** «20 dic 2026» a partir de una fecha ISO. */
export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es', { day: '2-digit', month: 'short', year: 'numeric' });
}

function textOrNull(value: string): string | null {
  return value.trim() || null;
}

/** Crear una solicitud de vehículos: para qué es, a qué ubicación, cuándo y cuáles vehículos. */
@Component({
  selector: 'gx-new-request-page',
  imports: [ButtonModule, MessageModule, VehicleFinder],
  templateUrl: './new-request-page.html',
})
export class NewRequestPage {
  private readonly api = inject(InventoryApi);

  protected readonly copy = REQUEST_COPY;
  protected readonly splitVin = splitVin;
  protected readonly shortDate = shortDate;
  protected readonly maxVehicles = MAX_VEHICLES;
  protected readonly today = todayIso();

  readonly types = signal<RequestType[]>([]);
  readonly groups = signal<DestinationGroup[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);

  readonly typeId = signal('');
  readonly destinationId = signal('');
  readonly requiredDate = signal(todayIso());
  readonly vehicles = signal<Vehicle[]>([]);
  readonly comment = signal('');
  readonly pickNotice = signal<string | null>(null);

  readonly sending = signal(false);
  readonly sendError = signal<string | null>(null);
  readonly created = signal<VehicleRequestDetail | null>(null);

  readonly destination = computed(() => this.groups().flatMap((group) => group.locations).find((location) => location.id === this.destinationId()) ?? null);
  readonly selectedType = computed(() => this.types().find((type) => type.id === this.typeId()) ?? null);
  /** Los vehículos de la lista que ya están en el destino: no se pueden pedir allí. */
  readonly atDestination = computed(() => (this.destinationId() ? this.vehicles().filter((vehicle) => vehicle.locationId === this.destinationId()) : []));
  readonly dateValid = computed(() => /^\d{4}-\d{2}-\d{2}$/.test(this.requiredDate()) && this.requiredDate() >= this.today);
  readonly limitReached = computed(() => this.vehicles().length >= MAX_VEHICLES);
  readonly canSend = computed(
    () => !!this.typeId() && !!this.destinationId() && this.dateValid() && this.vehicles().length > 0 && this.atDestination().length === 0 && !this.sending(),
  );
  /** Qué falta, para decírselo a la persona en vez de dejarle el botón apagado sin explicación. */
  readonly missing = computed(() => {
    if (!this.typeId()) return this.copy.missingType;
    if (!this.destinationId()) return this.copy.missingDestination;
    if (!this.dateValid()) return this.copy.dateInvalid;
    if (this.vehicles().length === 0) return this.copy.missingVehicles;
    if (this.atDestination().length > 0) return this.copy.atDestinationHelp;
    return null;
  });

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(null);
    try {
      const [types, warehouses, locations] = await Promise.all([
        firstValueFrom(this.api.requestTypes(true)),
        firstValueFrom(this.api.warehouses()),
        firstValueFrom(this.api.locations()),
      ]);
      this.types.set(types);
      this.groups.set(
        warehouses
          .filter((warehouse) => warehouse.isActive)
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((warehouse) => ({ warehouse, locations: locations.filter((location) => location.warehouseId === warehouse.id && location.isActive).sort((a, b) => a.name.localeCompare(b.name)) }))
          .filter((group) => group.locations.length > 0),
      );
    } catch {
      this.loadError.set(this.copy.loadFailed);
    } finally {
      this.loading.set(false);
    }
  }

  onPicked(vehicle: Vehicle): void {
    if (this.vehicles().some((current) => current.id === vehicle.id)) {
      this.pickNotice.set(this.copy.alreadyAdded(vehicle.vin));
      return;
    }
    if (this.limitReached()) {
      return;
    }
    this.vehicles.update((list) => [...list, vehicle]);
    this.pickNotice.set(this.copy.added(vehicle.vin));
  }

  remove(vehicleId: string): void {
    this.vehicles.update((list) => list.filter((vehicle) => vehicle.id !== vehicleId));
    this.pickNotice.set(null);
  }

  async send(): Promise<void> {
    if (!this.canSend()) {
      return;
    }
    this.sending.set(true);
    this.sendError.set(null);
    try {
      this.created.set(
        await firstValueFrom(
          this.api.createVehicleRequest({
            requestTypeId: this.typeId(),
            destinationLocationId: this.destinationId(),
            requiredDate: this.requiredDate(),
            vehicleIds: this.vehicles().map((vehicle) => vehicle.id),
            comment: textOrNull(this.comment()),
          }),
        ),
      );
    } catch (error) {
      this.sendError.set(receptionErrorMessage(error));
    } finally {
      this.sending.set(false);
    }
  }

  /** Vuelve a empezar para crear otra solicitud. */
  reset(): void {
    this.created.set(null);
    this.typeId.set('');
    this.destinationId.set('');
    this.requiredDate.set(todayIso());
    this.vehicles.set([]);
    this.comment.set('');
    this.pickNotice.set(null);
    this.sendError.set(null);
  }
}
