import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type {
  Box,
  Location,
  SyncRunSummary,
  Vehicle,
  LocationSyncResult,
  Warehouse,
  WarehouseSyncResult,
} from '@gestyx/contracts-inventory';

/** Habla con la API de inventario. Las rutas pasan por el proxy de desarrollo (/api → backend). */
@Injectable({ providedIn: 'root' })
export class InventoryApi {
  private readonly http = inject(HttpClient);

  warehouses() {
    return this.http.get<Warehouse[]>('/api/warehouses');
  }

  /** Sin argumento trae todas las ubicaciones; con `warehouseId`, solo las de esa bodega. */
  locations(warehouseId?: string) {
    return this.http.get<Location[]>('/api/locations', {
      params: warehouseId ? { warehouseId } : {},
    });
  }

  /** Vehículos en inventario. `search` busca dentro del VIN, la placa o el número de motor. */
  vehicles(options: { search?: string; warehouseId?: string; limit?: number } = {}) {
    const params: Record<string, string> = {};
    if (options.search) params['search'] = options.search;
    if (options.warehouseId) params['warehouseId'] = options.warehouseId;
    if (options.limit) params['limit'] = String(options.limit);
    return this.http.get<Vehicle[]>('/api/vehicles', { params });
  }

  vehicle(id: string) {
    return this.http.get<Vehicle>(`/api/vehicles/${id}`);
  }

  /** Última ejecución terminada de cada sincronización (bodegas, ubicaciones, vehículos). */
  latestSyncs() {
    return this.http.get<SyncRunSummary[]>('/api/sync-runs/latest');
  }

  syncWarehouses() {
    return this.http.post<WarehouseSyncResult>('/api/warehouses/sync', {});
  }

  /** Sin argumento sincroniza todas las ubicaciones; con `warehouseId`, solo las de esa bodega. */
  syncLocations(warehouseId?: string) {
    return this.http.post<LocationSyncResult>(
      '/api/locations/sync',
      {},
      { params: warehouseId ? { warehouseId } : {} },
    );
  }

  /** Box de una ubicación (o todos si no se pasa `locationId`). */
  boxes(locationId?: string) {
    return this.http.get<Box[]>('/api/boxes', { params: locationId ? { locationId } : {} });
  }

  createBox(box: { locationId: string; name: string }) {
    return this.http.post<Box>('/api/boxes', box);
  }

  updateBox(id: string, changes: { name?: string; isActive?: boolean }) {
    return this.http.patch<Box>(`/api/boxes/${id}`, changes);
  }
}
