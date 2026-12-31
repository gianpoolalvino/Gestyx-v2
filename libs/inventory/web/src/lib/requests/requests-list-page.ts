import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { RequestStatus, VehicleRequest } from '@gestyx/contracts-inventory';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { firstValueFrom } from 'rxjs';
import { InventoryApi } from '../warehouses/inventory-api';
import { ALERT_LABELS, STATUS_LABELS, formatDate, formatDay } from './request-status';

export type RequestFilter = RequestStatus | 'open' | 'all';

/** Listado de solicitudes de vehículos. Por defecto, las que siguen en curso. */
@Component({
  selector: 'gx-requests-list-page',
  imports: [FormsModule, RouterLink, ButtonModule, InputTextModule, MessageModule, SelectModule, TableModule],
  templateUrl: './requests-list-page.html',
})
export class RequestsListPage implements OnInit {
  private readonly api = inject(InventoryApi);
  /** La fila de la tabla llega sin tipo a la plantilla: por eso se traduce aquí. */
  protected readonly statusLabel = (row: VehicleRequest) => STATUS_LABELS[row.status];
  protected readonly alertLabel = (row: VehicleRequest) => ALERT_LABELS[row.alert];
  protected readonly formatDate = formatDate;
  protected readonly formatDay = formatDay;
  protected readonly statusOptions: { label: string; value: RequestFilter }[] = [
    { label: 'En curso', value: 'open' },
    { label: 'Todas', value: 'all' },
    ...(Object.keys(STATUS_LABELS) as RequestStatus[]).map((value) => ({ label: STATUS_LABELS[value], value })),
  ];

  readonly rows = signal<VehicleRequest[]>([]);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly status = signal<RequestFilter>('open');
  readonly search = signal('');
  /** Para descartar una respuesta vieja que llegue después de una nueva. */
  private latest = 0;

  ngOnInit(): void {
    void this.reload();
  }

  async reload(): Promise<void> {
    const ticket = ++this.latest;
    this.loading.set(true);
    this.failed.set(false);
    try {
      const rows = await firstValueFrom(this.api.vehicleRequests({ status: this.status(), search: this.search().trim() }));
      if (ticket === this.latest) this.rows.set(rows);
    } catch {
      if (ticket === this.latest) this.failed.set(true);
    } finally {
      if (ticket === this.latest) this.loading.set(false);
    }
  }

  onStatus(status: RequestFilter): void {
    this.status.set(status);
    void this.reload();
  }
}
