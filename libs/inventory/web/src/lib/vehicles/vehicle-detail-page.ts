import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { Box, Location, Vehicle, VehicleEvent } from '@gestyx/contracts-inventory';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { firstValueFrom } from 'rxjs';
import { InventoryApi } from '../warehouses/inventory-api';
import { EVENT_LABELS, movementText } from './vehicle-events';

/** Ficha de un vehículo y su historial de movimientos. */
@Component({
  selector: 'gx-vehicle-detail-page',
  imports: [RouterLink, ButtonModule, MessageModule],
  templateUrl: './vehicle-detail-page.html',
})
export class VehicleDetailPage implements OnInit {
  private readonly api = inject(InventoryApi);
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';
  protected readonly labels = EVENT_LABELS;

  readonly vehicle = signal<Vehicle | null>(null);
  readonly events = signal<VehicleEvent[]>([]);
  readonly locations = signal<Location[]>([]);
  readonly boxes = signal<Box[]>([]);
  readonly failed = signal(false);

  protected readonly movement = (event: VehicleEvent) => movementText(event, this.locations(), this.boxes());
  protected readonly when = (iso: string) => new Date(iso).toLocaleString('es', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  protected readonly place = () => {
    const vehicle = this.vehicle();
    return [this.locations().find((l) => l.id === vehicle?.locationId)?.name, this.boxes().find((b) => b.id === vehicle?.boxId)?.name].filter(Boolean).join(' · ') || 'Sin ubicación';
  };

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.failed.set(false);
    try {
      const [vehicle, events, locations, boxes] = await Promise.all([
        firstValueFrom(this.api.vehicle(this.id)),
        firstValueFrom(this.api.vehicleEvents(this.id)),
        firstValueFrom(this.api.locations()),
        firstValueFrom(this.api.boxes()),
      ]);
      this.locations.set(locations);
      this.boxes.set(boxes);
      this.events.set(events);
      this.vehicle.set(vehicle);
    } catch {
      this.failed.set(true);
    }
  }
}
