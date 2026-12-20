import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { Location, RequestType, Vehicle, VehicleRequestDetail, Warehouse } from '@gestyx/contracts-inventory';
import { MAX_VEHICLES, NewRequestPage, todayIso } from './new-request-page';
import { REQUEST_COPY } from './request-copy';

const type = (id: string, name: string, dueDays: number): RequestType => ({ id, code: id, name, dueDays, firstAlertDays: 1, finalAlertDays: 2, isActive: true });
const TYPES = [type('t1', 'Entrega', 5), type('t2', 'Taller', 3)];
const warehouse = (id: string, name: string, isActive = true): Warehouse => ({ id, dmsId: id, name, isActive, syncedAt: null });
const WAREHOUSES = [warehouse('w2', 'SUR'), warehouse('w1', 'NORTE'), warehouse('w3', 'VACIA'), warehouse('w4', 'CERRADA', false)];
const location = (id: string, name: string, warehouseId: string, isActive = true): Location => ({ id, warehouseId, dmsCode: id, name, isActive, syncedAt: null });
const LOCATIONS = [location('l1', 'TENJO', 'w1'), location('l2', 'AMERICAS', 'w2'), location('l3', 'ALISTAMIENTO', 'w1'), location('l4', 'VIEJA', 'w1', false), location('l5', 'X', 'w4')];
const vehicle = (id: string, vin: string, locationId: string | null = 'l1'): Vehicle => ({
  id, vin, engineNumber: null, plate: null, brandCode: 'CHE', brand: 'CHEVROLET', model: 'COLORADO', modelCode: null, modelYear: 2024,
  mileage: 10, colorCode: null, color: 'GRIS', warehouseId: 'w1', locationId, boxId: null, syncedAt: null,
});
const created = (over: Partial<VehicleRequestDetail> = {}): VehicleRequestDetail => ({
  id: 'r1', number: 6311, typeId: 't1', typeCode: 't1', typeName: 'Entrega', destinationLocationId: 'l2', destinationLocationName: 'AMERICAS', destinationWarehouseName: 'SUR',
  requiredDate: '2026-12-25', comment: null, status: 'sent', requestedByEmail: null, createdAt: '2026-12-20T10:00:00.000Z', dueAt: '2026-12-25T10:00:00.000Z', alert: 'none', items: [], events: [], ...over,
});
const settle = () => new Promise((resolve) => setTimeout(resolve));

describe('todayIso', () => {
  it('da AAAA-MM-DD con la hora del equipo, con ceros a la izquierda', () => {
    expect(todayIso(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(todayIso(new Date(2026, 11, 20))).toBe('2026-12-20');
  });
});

describe('NewRequestPage', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<NewRequestPage>;
  let page: NewRequestPage;

  /** Crea la pantalla y responde lo que pide al abrirse: tipos, bodegas y ubicaciones. */
  async function create(types: RequestType[] = TYPES) {
    TestBed.configureTestingModule({ imports: [NewRequestPage], providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(NewRequestPage);
    page = fixture.componentInstance;
    fixture.detectChanges();
    const typesRequest = http.expectOne((r) => r.url === '/api/request-types');
    expect(typesRequest.request.params.get('onlyActive')).toBe('true');
    typesRequest.flush(types);
    http.expectOne('/api/warehouses').flush(WAREHOUSES);
    http.expectOne('/api/locations').flush(LOCATIONS);
    await settle();
    fixture.detectChanges();
  }
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  /** Deja el formulario listo para enviar: tipo, destino y un vehículo. */
  function fill() {
    page.typeId.set('t1');
    page.destinationId.set('l2');
    page.onPicked(vehicle('v1', 'SEEDCHEV000000002'));
  }
  afterEach(() => http.verify());

  describe('al abrirse', () => {
    it('ofrece los tipos y agrupa las ubicaciones activas por bodega (sin bodegas vacías ni cerradas)', async () => {
      await create();
      expect(page.types().map((t) => t.name)).toEqual(['Entrega', 'Taller']);
      expect(page.groups().map((g) => g.warehouse.name)).toEqual(['NORTE', 'SUR']);
      expect(page.groups()[0].locations.map((l) => l.name)).toEqual(['ALISTAMIENTO', 'TENJO']);
      expect(text()).toContain(REQUEST_COPY.typeDays(5));
    });

    it('si falla la carga lo dice y deja reintentar', async () => {
      TestBed.configureTestingModule({ imports: [NewRequestPage], providers: [provideHttpClient(), provideHttpClientTesting()] });
      http = TestBed.inject(HttpTestingController);
      fixture = TestBed.createComponent(NewRequestPage);
      page = fixture.componentInstance;
      fixture.detectChanges();
      http.expectOne((r) => r.url === '/api/request-types').flush('x', { status: 500, statusText: 'x' });
      http.expectOne('/api/warehouses').flush([]);
      http.expectOne('/api/locations').flush([]);
      await settle();
      expect(page.loadError()).toBe(REQUEST_COPY.loadFailed);
      const retry = page.load();
      http.expectOne((r) => r.url === '/api/request-types').flush(TYPES);
      http.expectOne('/api/warehouses').flush(WAREHOUSES);
      http.expectOne('/api/locations').flush(LOCATIONS);
      await retry;
      expect(page.loadError()).toBeNull();
      expect(page.types().length).toBe(2);
    });
  });

  describe('vehículos', () => {
    it('agrega vehículos, no repite y se pueden quitar', async () => {
      await create();
      page.onPicked(vehicle('v1', 'SEEDCHEV000000002'));
      page.onPicked(vehicle('v2', 'SEEDKIA0000000004'));
      page.onPicked(vehicle('v1', 'SEEDCHEV000000002'));
      expect(page.vehicles().map((v) => v.id)).toEqual(['v1', 'v2']);
      expect(page.pickNotice()).toBe(REQUEST_COPY.alreadyAdded('SEEDCHEV000000002'));
      page.remove('v1');
      expect(page.vehicles().map((v) => v.id)).toEqual(['v2']);
    });

    it('no pasa del máximo por solicitud', async () => {
      await create();
      for (let i = 0; i < MAX_VEHICLES + 3; i++) page.onPicked(vehicle(`v${i}`, `VIN${i}`));
      expect(page.vehicles().length).toBe(MAX_VEHICLES);
      fixture.detectChanges();
      expect(text()).toContain(REQUEST_COPY.limitReached(MAX_VEHICLES));
    });

    it('un vehículo que ya está en el destino se marca y bloquea el envío', async () => {
      await create();
      fill();
      page.onPicked(vehicle('v9', 'SEEDKIA0000000009', 'l2'));
      fixture.detectChanges();
      expect(page.atDestination().map((v) => v.id)).toEqual(['v9']);
      expect(page.canSend()).toBe(false);
      expect(page.missing()).toBe(REQUEST_COPY.atDestinationHelp);
      expect(text()).toContain(REQUEST_COPY.atDestination('AMERICAS'));
      page.remove('v9');
      expect(page.canSend()).toBe(true);
    });
  });

  describe('enviar', () => {
    it('dice qué falta, en orden, antes de dejar enviar', async () => {
      await create();
      expect(page.canSend()).toBe(false);
      expect(page.missing()).toBe(REQUEST_COPY.missingType);
      page.typeId.set('t1');
      expect(page.missing()).toBe(REQUEST_COPY.missingDestination);
      page.destinationId.set('l2');
      expect(page.missing()).toBe(REQUEST_COPY.missingVehicles);
      page.onPicked(vehicle('v1', 'SEEDCHEV000000002'));
      expect(page.missing()).toBeNull();
      expect(page.canSend()).toBe(true);
    });

    it('una fecha anterior a hoy no deja enviar', async () => {
      await create();
      fill();
      page.requiredDate.set('2020-01-01');
      expect(page.dateValid()).toBe(false);
      expect(page.canSend()).toBe(false);
      expect(page.missing()).toBe(REQUEST_COPY.dateInvalid);
      page.requiredDate.set('');
      expect(page.dateValid()).toBe(false);
    });

    it('manda lo elegido, con el comentario recortado, y muestra el número', async () => {
      await create();
      fill();
      page.onPicked(vehicle('v2', 'SEEDKIA0000000004'));
      page.comment.set('  Para el cliente Pérez ');
      const sending = page.send();
      const req = http.expectOne('/api/vehicle-requests');
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ requestTypeId: 't1', destinationLocationId: 'l2', requiredDate: todayIso(), vehicleIds: ['v1', 'v2'], comment: 'Para el cliente Pérez' });
      req.flush(created({ items: [{ id: 'i1', vehicleId: 'v1', vin: 'A', brand: null, model: null, color: null, status: 'sent', rejectReason: null, statusChangedAt: '2026-12-20T10:00:00.000Z' }] }));
      await sending;
      fixture.detectChanges();
      expect(text()).toContain(REQUEST_COPY.sentTitle(6311));
      expect(text()).toContain(REQUEST_COPY.sentSummary('Entrega', 1, 'AMERICAS'));
    });

    it('un comentario vacío no se manda', async () => {
      await create();
      fill();
      page.comment.set('   ');
      const sending = page.send();
      const req = http.expectOne('/api/vehicle-requests');
      expect(req.request.body.comment).toBeNull();
      req.flush(created());
      await sending;
    });

    it('si la API rechaza, muestra su mensaje y conserva lo escrito', async () => {
      await create();
      fill();
      const sending = page.send();
      http.expectOne('/api/vehicle-requests').flush({ message: 'No se puede pedir: SEEDCHEV000000002 (ya está en otra solicitud abierta)' }, { status: 409, statusText: 'Conflict' });
      await sending;
      expect(page.sendError()).toBe('No se puede pedir: SEEDCHEV000000002 (ya está en otra solicitud abierta)');
      expect(page.created()).toBeNull();
      expect(page.vehicles().length).toBe(1);
      expect(page.canSend()).toBe(true);
    });

    it('no se envía dos veces mientras está enviando', async () => {
      await create();
      fill();
      const first = page.send();
      void page.send();
      const req = http.expectOne('/api/vehicle-requests');
      req.flush(created());
      await first;
    });

    it('«crear otra» deja todo limpio', async () => {
      await create();
      fill();
      const sending = page.send();
      http.expectOne('/api/vehicle-requests').flush(created());
      await sending;
      page.reset();
      expect(page.created()).toBeNull();
      expect(page.typeId()).toBe('');
      expect(page.destinationId()).toBe('');
      expect(page.vehicles()).toEqual([]);
      expect(page.requiredDate()).toBe(todayIso());
    });
  });
});
