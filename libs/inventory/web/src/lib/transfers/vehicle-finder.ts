import { Component, inject, output, signal } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { firstValueFrom } from 'rxjs';
import type { Vehicle } from '@gestyx/contracts-inventory';
import { canSearchVin, cleanVinText, splitVin } from '../reception/vin-input';
import { VinScanner } from '../reception/vin-scanner';
import { InventoryApi } from '../warehouses/inventory-api';
import { TRANSFER_COPY } from './transfer-copy';

/** Cuántos vehículos se muestran como máximo al buscar: si hay más, hay que escribir más caracteres. */
const MAX_RESULTS = 8;

/**
 * Buscar un vehículo del inventario escribiendo (o escaneando) su VIN; basta con los últimos 6 caracteres. Si hay uno solo se
 * elige solo; si hay varios, se muestra la lista. Emite `picked` con el vehículo elegido.
 */
@Component({
  selector: 'gx-vehicle-finder',
  imports: [ButtonModule, VinScanner],
  template: `
    <section class="flex flex-col gap-4 rounded-xl border border-surface bg-surface-0 p-4 dark:bg-surface-900">
      <button type="button" class="flex min-h-16 w-full cursor-pointer items-center gap-3 rounded-xl bg-brand-blue px-4 py-3 text-left text-white" (click)="scanning.set(true)">
        <i class="pi pi-qrcode text-2xl" aria-hidden="true"></i>
        <span>
          <span class="block text-lg font-semibold">{{ copy.scanButton }}</span>
          <span class="block text-sm opacity-90">{{ copy.scanHelp }}</span>
        </span>
      </button>

      <!-- Una pistola lectora escribe el VIN y pulsa Enter: también envía este formulario -->
      <form class="flex flex-col gap-2" (submit)="$event.preventDefault(); search()">
        <label for="finder-vin-query" class="text-sm font-medium">{{ copy.typeLabel }}</label>
        <div class="flex gap-2">
          <input
            id="finder-vin-query"
            class="h-12 min-w-0 flex-1 rounded-lg border border-surface-300 bg-surface-0 px-3 font-mono text-base uppercase placeholder:font-sans placeholder:normal-case dark:border-surface-700 dark:bg-surface-900"
            type="text"
            autocomplete="off"
            autocapitalize="characters"
            spellcheck="false"
            [placeholder]="copy.typePlaceholder"
            [value]="query()"
            (input)="query.set($any($event.target).value)"
          />
          <p-button type="submit" [label]="searching() ? copy.searching : copy.searchButton" size="large" [disabled]="searching()" />
        </div>
      </form>

      @if (notice(); as message) {
        <p class="text-sm text-muted-color" role="status">{{ message }}</p>
      }
      @if (results().length > 0) {
        <ul class="flex flex-col gap-2">
          @for (item of results(); track item.id) {
            <li>
              <button type="button" class="flex min-h-14 w-full cursor-pointer flex-col items-start rounded-lg border border-surface px-3 py-2 text-left hover:bg-surface-100 dark:hover:bg-surface-800" [attr.aria-label]="'Elegir ' + item.vin" (click)="pick(item)">
                <span class="font-mono text-sm">
                  <span class="text-muted-color">{{ splitVin(item.vin).head }}</span><span class="font-bold">{{ splitVin(item.vin).tail }}</span>
                </span>
                <span class="text-xs text-muted-color">{{ item.brand }} {{ item.model }}{{ item.color ? ' · ' + item.color : '' }}</span>
              </button>
            </li>
          }
        </ul>
      }
    </section>
    @if (scanning()) {
      <gx-vin-scanner (scanned)="onScanned($event)" (cancelled)="scanning.set(false)" />
    }
  `,
})
export class VehicleFinder {
  private readonly api = inject(InventoryApi);

  protected readonly copy = TRANSFER_COPY;
  protected readonly splitVin = splitVin;

  readonly picked = output<Vehicle>();
  readonly query = signal('');
  readonly scanning = signal(false);
  readonly searching = signal(false);
  readonly results = signal<Vehicle[]>([]);
  readonly notice = signal<string | null>(null);
  private searchToken = 0;

  onScanned(text: string): void {
    this.scanning.set(false);
    this.query.set(cleanVinText(text));
    void this.search();
  }

  /** Elige un vehículo y deja la búsqueda limpia, lista para buscar el siguiente. */
  pick(vehicle: Vehicle): void {
    this.picked.emit(vehicle);
    this.query.set('');
    this.results.set([]);
    this.notice.set(null);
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
        this.pick(found[0]);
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
}
