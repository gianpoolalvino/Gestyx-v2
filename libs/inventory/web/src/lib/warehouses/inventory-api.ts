import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type {
  Arrival,
  Box,
  CompleteReceptionsResult,
  ReceptionChecklist,
  ReceptionDetail,
  ReceptionListItem,
  ReceptionPhoto,
  VehiclePhotoKey,
  ReceptionSummary,
  RequestType,
  TransferStatus,
  VehicleReception,
  RequestStatus,
  VehicleRequest,
  VehicleEvent,
  VehicleRequestDetail,
  VehicleTransfer,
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

  /** Diario del vehículo, del más reciente al más antiguo. */
  vehicleEvents(id: string) {
    return this.http.get<VehicleEvent[]>(`/api/vehicles/${id}/events`);
  }

  /** Tipos de solicitud con sus plazos; `onlyActive` deja solo los que se pueden usar en solicitudes nuevas. */
  requestTypes(onlyActive = false) {
    return this.http.get<RequestType[]>('/api/request-types', { params: onlyActive ? { onlyActive: 'true' } : {} });
  }

  /** Solicitudes de vehículos; `open` = las que siguen en curso. */
  vehicleRequests(options: { status?: RequestStatus | 'open' | 'all'; search?: string } = {}) {
    const params: Record<string, string> = {};
    if (options.status) params['status'] = options.status;
    if (options.search) params['search'] = options.search;
    return this.http.get<VehicleRequest[]>('/api/vehicle-requests', { params });
  }

  vehicleRequest(id: string) {
    return this.http.get<VehicleRequestDetail>(`/api/vehicle-requests/${id}`);
  }

  /** Sin `itemIds` avanzan todos los vehículos que puedan pasar a ese estado. */
  changeRequestStatus(id: string, body: { to: RequestStatus; itemIds?: string[]; notes?: string | null; actorEmail?: string | null }) {
    return this.http.post<VehicleRequestDetail>(`/api/vehicle-requests/${id}/status`, body);
  }

  /** Crea una solicitud de vehículos para una ubicación. */
  createVehicleRequest(body: { requestTypeId: string; destinationLocationId: string; requiredDate: string; vehicleIds: string[]; comment?: string | null; requestedByEmail?: string | null }) {
    return this.http.post<VehicleRequestDetail>('/api/vehicle-requests', body);
  }

  /** Cambia el box de un vehículo (`null` lo deja sin box). El box debe ser de la ubicación donde está el vehículo. */
  assignBox(vehicleId: string, boxId: string | null, actorEmail?: string | null) {
    return this.http.patch<Vehicle>(`/api/vehicles/${vehicleId}/box`, { boxId, ...(actorEmail ? { actorEmail } : {}) });
  }

  /** Traslados entre ubicaciones. Por defecto los pendientes de confirmar (`in_transit`). */
  transfers(options: { status?: TransferStatus | 'all'; toLocationId?: string; locationId?: string; search?: string; limit?: number } = {}) {
    const params: Record<string, string> = {};
    if (options.status) params['status'] = options.status;
    if (options.toLocationId) params['toLocationId'] = options.toLocationId;
    if (options.locationId) params['locationId'] = options.locationId;
    if (options.search) params['search'] = options.search;
    if (options.limit) params['limit'] = String(options.limit);
    return this.http.get<VehicleTransfer[]>('/api/transfers', { params });
  }

  /** Envía un vehículo a otra ubicación de su bodega: ya queda allí, pendiente de que el destino lo confirme. */
  sendTransfer(body: { vehicleId: string; toLocationId: string; toBoxId?: string | null; carrier?: string | null; driver?: string | null; truckPlate?: string | null; notes?: string | null; sentByEmail?: string | null }) {
    return this.http.post<VehicleTransfer>('/api/transfers', body);
  }

  /** El destino confirma que el vehículo llegó. */
  receiveTransfer(id: string, body: { notes?: string | null; receivedByEmail?: string | null } = {}) {
    return this.http.post<VehicleTransfer>(`/api/transfers/${id}/receive`, body);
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

  /** Vehículos del buzón que se pueden recibir (pendientes o en revisión) que coinciden con el VIN, completo o los últimos 6. */
  receivableArrivals(search: string, limit = 20) {
    return this.http.get<Arrival[]>('/api/arrivals', {
      params: { status: 'receivable', search, limit: String(limit) },
    });
  }

  /** Recibe un vehículo del buzón: crea el vehículo y su recepción (queda «en registro» hasta cerrar la tanda). */
  receiveArrival(
    arrivalId: string,
    body: { locationId: string; boxId?: string | null; mileage?: number | null; notes?: string | null; checklist?: ReceptionChecklist | null },
  ) {
    return this.http.post<VehicleReception>(`/api/arrivals/${arrivalId}/reception`, body);
  }

  /** Recepciones que siguen «en registro» (sin cerrar). */
  openReceptions() {
    return this.http.get<ReceptionListItem[]>('/api/receptions', { params: { status: 'in_progress' } });
  }

  /** Una recepción con su vehículo, dónde quedó, checklist, guía (y los vehículos que vinieron con ella) y diario. */
  receptionDetail(id: string) {
    return this.http.get<ReceptionDetail>(`/api/receptions/${id}`);
  }

  /** Sube una foto del ingreso; sin `slot` es una foto de detalle. */
  uploadReceptionPhoto(receptionId: string, photo: Blob, slot?: VehiclePhotoKey) {
    const body = new FormData();
    if (slot) body.append('slot', slot);
    body.append('file', photo, photo.type === 'image/webp' ? 'foto.webp' : 'foto.jpg');
    return this.http.post<ReceptionPhoto>(`/api/receptions/${receptionId}/photos`, body);
  }

  /** Sube la foto o el PDF de una guía que aún no tiene archivo. */
  uploadGuideFile(deliveryNoteId: string, file: Blob, name: string) {
    const body = new FormData();
    body.append('file', file, name);
    return this.http.post<void>(`/api/delivery-notes/${deliveryNoteId}/file`, body);
  }

  /** Corrige una recepción (kilometraje, observaciones, checklist). Lo que no se manda no se toca; `null` lo borra. Devuelve el ingreso al día. */
  updateReception(id: string, body: { mileage?: number | null; notes?: string | null; checklist?: ReceptionChecklist | null; editedByEmail?: string | null }) {
    return this.http.patch<ReceptionDetail>(`/api/receptions/${id}`, body);
  }

  /** Todas las recepciones (cualquier estado) recibidas en el rango; `to` queda excluido. */
  receptionsBetween(from: Date, to: Date, limit = 500) {
    return this.http.get<ReceptionListItem[]>('/api/receptions', {
      params: { status: 'all', from: from.toISOString(), to: to.toISOString(), limit: String(limit) },
    });
  }

  /** Las cifras de las tarjetas; `since` es el inicio de hoy en la zona de quien consulta. */
  receptionSummary(since: Date) {
    return this.http.get<ReceptionSummary>('/api/receptions/summary', { params: { since: since.toISOString() } });
  }

  /** Cierra la tanda: vincula la guía (opcional) y hace visibles los vehículos. */
  completeReceptions(body: { receptionIds: string[]; deliveryNoteNumber?: string | null; guideVins?: string[] | null }) {
    return this.http.post<CompleteReceptionsResult>('/api/receptions/complete', body);
  }
}
