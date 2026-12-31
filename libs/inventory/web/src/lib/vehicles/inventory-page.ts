import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { Location, Vehicle, Warehouse } from '@gestyx/contracts-inventory';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { firstValueFrom } from 'rxjs';
import { InventoryApi } from '../warehouses/inventory-api';

/** Tope de la API: si llegan tantos, puede haber más que no se ven. */
export const INVENTORY_LIMIT = 500;

/** Vehículos en inventario, por bodega o buscando por VIN, placa o motor. */
@Component({
  selector: 'gx-inventory-page',
  imports: [FormsModule, RouterLink, ButtonModule, InputTextModule, MessageModule, SelectModule, TableModule],
  templateUrl: './inventory-page.html',
})
export class InventoryPage implements OnInit {
  private readonly api = inject(InventoryApi);
  protected readonly limit = INVENTORY_LIMIT;

  readonly rows = signal<Vehicle[]>([]);
  readonly warehouses = signal<Warehouse[]>([]);
  readonly locations = signal<Location[]>([]);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly search = signal('');
  readonly warehouseId = signal<string | null>(null);
  private latest = 0;

  protected readonly warehouseName = (v: Vehicle) => this.warehouses().find((w) => w.id === v.warehouseId)?.name ?? '—';
  protected readonly locationName = (v: Vehicle) => this.locations().find((l) => l.id === v.locationId)?.name ?? '—';

  ngOnInit(): void {
    void this.reload();
  }

  async reload(): Promise<void> {
    const ticket = ++this.latest;
    this.loading.set(true);
    this.failed.set(false);
    try {
      const [rows, warehouses, locations] = await Promise.all([
        firstValueFrom(this.api.vehicles({ search: this.search().trim(), warehouseId: this.warehouseId() ?? undefined, limit: INVENTORY_LIMIT })),
        firstValueFrom(this.api.warehouses()),
        firstValueFrom(this.api.locations()),
      ]);
      if (ticket !== this.latest) return;
      this.warehouses.set(warehouses);
      this.locations.set(locations);
      this.rows.set(rows);
    } catch {
      if (ticket === this.latest) this.failed.set(true);
    } finally {
      if (ticket === this.latest) this.loading.set(false);
    }
  }

  onWarehouse(id: string | null): void {
    this.warehouseId.set(id);
    void this.reload();
  }
}
