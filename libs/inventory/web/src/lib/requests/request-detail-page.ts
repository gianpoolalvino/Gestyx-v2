import { Component, computed, inject, signal, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { RequestStatus, VehicleRequestDetail } from '@gestyx/contracts-inventory';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { TextareaModule } from 'primeng/textarea';
import { firstValueFrom } from 'rxjs';
import { InventoryApi } from '../warehouses/inventory-api';
import { ALERT_LABELS, STATUS_LABELS, bulkSteps, canReject, formatDate, formatDateTime, formatDay, nextStep } from './request-status';

/** Detalle de una solicitud: sus vehículos, su historial y el paso de cada uno al estado siguiente. */
@Component({
  selector: 'gx-request-detail-page',
  imports: [FormsModule, RouterLink, ButtonModule, MessageModule, TextareaModule],
  templateUrl: './request-detail-page.html',
})
export class RequestDetailPage implements OnInit {
  private readonly api = inject(InventoryApi);
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';
  protected readonly statusLabels = STATUS_LABELS;
  protected readonly alertLabels = ALERT_LABELS;
  protected readonly nextStep = nextStep;
  protected readonly canReject = canReject;
  protected readonly formatDate = formatDate;
  protected readonly formatDateTime = formatDateTime;
  protected readonly formatDay = formatDay;

  readonly request = signal<VehicleRequestDetail | null>(null);
  readonly loadFailed = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  /** Vehículo que se está por rechazar (id del renglón). */
  readonly rejecting = signal<string | null>(null);
  readonly reason = signal('');
  readonly steps = computed(() => bulkSteps(this.request()?.items ?? []));

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loadFailed.set(false);
    try {
      this.request.set(await firstValueFrom(this.api.vehicleRequest(this.id)));
    } catch {
      this.loadFailed.set(true);
    }
  }

  startReject(itemId: string): void {
    this.rejecting.set(itemId);
    this.reason.set('');
  }

  async confirmReject(): Promise<void> {
    const itemId = this.rejecting();
    const notes = this.reason().trim();
    if (itemId && notes) {
      await this.move('rejected', [itemId], notes);
    }
  }

  /** Sin `itemIds` avanzan todos los vehículos que puedan pasar a ese estado. */
  async move(to: RequestStatus, itemIds?: string[], notes?: string): Promise<void> {
    if (this.saving()) return;
    this.saving.set(true);
    this.error.set(null);
    try {
      this.request.set(await firstValueFrom(this.api.changeRequestStatus(this.id, { to, itemIds, notes })));
      this.rejecting.set(null);
    } catch (error) {
      const message = error instanceof HttpErrorResponse ? error.error?.message : null;
      this.error.set(typeof message === 'string' ? message : 'No se pudo cambiar el estado. Inténtalo de nuevo.');
      // Puede que otra persona la haya movido: se vuelve a pedir.
      await this.load();
    } finally {
      this.saving.set(false);
    }
  }
}
