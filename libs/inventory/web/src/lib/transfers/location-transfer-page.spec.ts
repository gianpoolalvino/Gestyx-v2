import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { Box, Location, Vehicle, VehicleTransfer } from '@gestyx/contracts-inventory';
import { LocationTransferPage, daysSince } from './location-transfer-page';
import { TRANSFER_COPY } from './transfer-copy';

const vehicle = (over: Partial<Vehicle> = {}): Vehicle => ({
  id: 'v1', vin: 'SEEDCHEV000000002', engineNumber: null, plate: null, brandCode: 'CHE', brand: 'CHEVROLET', model: 'COLORADO', modelCode: null, modelYear: 2024,
  mileage: 10, colorCode: null, color: 'GRIS', warehouseId: 'w1', locationId: 'l1', boxId: null, syncedAt: null, ...over,
});
const location = (id: string, name: string, warehouseId = 'w1', isActive = true): Location => ({ id, warehouseId, dmsCode: id, name, isActive, syncedAt: null });
const LOCATIONS = [location('l1', 'TENJO'), location('l2', 'PARQUEADERO'), location('l3', 'ALISTAMIENTO'), location('l4', 'CERRADA', 'w1', false), location('l9', 'OTRA BODEGA', 'w2')];
const box = (id: string, name: string, isActive = true): Box => ({ id, locationId: 'l2', name, isActive });
const transfer = (over: Partial<VehicleTransfer> = {}): VehicleTransfer => ({
  id: 't1', vehicleId: 'v1', vin: 'SEEDCHEV000000002', brand: 'CHEVROLET', model: 'COLORADO', color: 'GRIS', status: 'in_transit',
  fromLocationId: 'l1', fromLocationName: 'TENJO', fromBoxName: null, toLocationId: 'l2', toLocationName: 'PARQUEADERO', toBoxName: 'A1',
  sentAt: new Date().toISOString(), sentByEmail: 'ana@x.com', receivedAt: null, receivedByEmail: null, carrier: 'BARGRUAS', driver: 'Juan', truckPlate: 'ABC123', notes: null, receiveNotes: null, ...over,
});
const settle = () => new Promise((resolve) => setTimeout(resolve));

describe('LocationTransferPage', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<LocationTransferPage>;
  let page: LocationTransferPage;

  /** Crea la pantalla y responde lo que pide al abrirse: las ubicaciones y los pendientes. */
  async function create(pending: VehicleTransfer[] = []) {
    TestBed.configureTestingModule({ imports: [LocationTransferPage], providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(LocationTransferPage);
    page = fixture.componentInstance;
    fixture.detectChanges();
    http.expectOne('/api/locations').flush(LOCATIONS);
    http.expectOne((r) => r.url === '/api/transfers').flush(pending);
    await settle();
    fixture.detectChanges();
  }
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  afterEach(() => http.verify());

  describe('enviar', () => {
    it('solo ofrece ubicaciones activas de la misma bodega, menos donde ya está', async () => {
      await create();
      page.onPicked(vehicle());
      expect(page.destinations().map((l) => l.name)).toEqual(['ALISTAMIENTO', 'PARQUEADERO']);
      expect(page.currentLocationName()).toBe('TENJO');
    });

    it('un vehículo sin ubicación lo explica', async () => {
      await create();
      page.onPicked(vehicle({ locationId: null }));
      fixture.detectChanges();
      expect(page.destinations()).toEqual([]);
      expect(text()).toContain(TRANSFER_COPY.noLocation);
    });

    it('al elegir destino trae sus boxes activos; sin elegir no se puede enviar', async () => {
      await create();
      page.onPicked(vehicle());
      expect(page.canSend()).toBe(false);
      expect(page.sendLabel()).toBe(TRANSFER_COPY.pickDestination);
      const choosing = page.onDestination('l2');
      http.expectOne((r) => r.url === '/api/boxes' && r.params.get('locationId') === 'l2').flush([box('b1', 'A1'), box('b2', 'VIEJO', false)]);
      await choosing;
      expect(page.activeDestinationBoxes().map((b) => b.name)).toEqual(['A1']);
      expect(page.canSend()).toBe(true);
      expect(page.sendLabel()).toBe(TRANSFER_COPY.send('PARQUEADERO'));
    });

    it('cambiar de destino limpia el box elegido', async () => {
      await create();
      page.onPicked(vehicle());
      const first = page.onDestination('l2');
      http.expectOne((r) => r.url === '/api/boxes').flush([box('b1', 'A1')]);
      await first;
      page.chooseBox('b1');
      const second = page.onDestination('l3');
      http.expectOne((r) => r.url === '/api/boxes').flush([]);
      await second;
      expect(page.toBoxId()).toBeNull();
    });

    it('si fallan los boxes se puede enviar igual (llegará sin box)', async () => {
      await create();
      page.onPicked(vehicle());
      const choosing = page.onDestination('l2');
      http.expectOne((r) => r.url === '/api/boxes').flush('x', { status: 500, statusText: 'x' });
      await choosing;
      expect(page.canSend()).toBe(true);
      expect(page.loadingBoxes()).toBe(false);
    });

    it('envía con POST: lo del transporte recortado y vacío como null', async () => {
      await create();
      page.onPicked(vehicle());
      const choosing = page.onDestination('l2');
      http.expectOne((r) => r.url === '/api/boxes').flush([box('b1', 'A1')]);
      await choosing;
      page.chooseBox('b1');
      page.carrier.set(' BARGRUAS ');
      page.driver.set('   ');
      page.truckPlate.set('abc123');
      const sending = page.send();
      const request = http.expectOne('/api/transfers');
      expect(request.request.method).toBe('POST');
      expect(request.request.body).toEqual({ vehicleId: 'v1', toLocationId: 'l2', toBoxId: 'b1', carrier: 'BARGRUAS', driver: null, truckPlate: 'abc123', notes: null });
      request.flush(transfer());
      await sending;
      expect(page.sent()).toBe(TRANSFER_COPY.sent('SEEDCHEV000000002', 'PARQUEADERO'));
      http.expectOne((r) => r.url === '/api/transfers').flush([transfer()]); // refresca los pendientes
      await settle();
      expect(page.pendingCount()).toBe(1);
    });

    it('si el servidor rechaza, deja el mensaje y se puede reintentar', async () => {
      await create();
      page.onPicked(vehicle());
      const choosing = page.onDestination('l2');
      http.expectOne((r) => r.url === '/api/boxes').flush([]);
      await choosing;
      const sending = page.send();
      http.expectOne('/api/transfers').flush({ message: 'Este vehículo todavía está en un ingreso sin cerrar' }, { status: 409, statusText: 'x' });
      await sending;
      expect(page.sendError()).toBe('Este vehículo todavía está en un ingreso sin cerrar');
      expect(page.sent()).toBeNull();
      expect(page.canSend()).toBe(true);
    });

    it('«Enviar otro» vuelve a la búsqueda limpia', async () => {
      await create();
      page.onPicked(vehicle());
      page.resetForm();
      expect(page.vehicle()).toBeNull();
      expect(page.destinationId()).toBe('');
      expect(page.sent()).toBeNull();
    });
  });

  describe('por recibir', () => {
    it('muestra lo pendiente con el contador en la pestaña', async () => {
      await create([transfer(), transfer({ id: 't2', vin: 'SEEDKIA0000000004' })]);
      page.setTab('pending');
      http.expectOne((r) => r.url === '/api/transfers' && r.params.get('status') === 'in_transit').flush([transfer(), transfer({ id: 't2', vin: 'SEEDKIA0000000004' })]);
      await settle();
      fixture.detectChanges();
      expect(page.pendingCount()).toBe(2);
      expect(text()).toContain('TENJO → PARQUEADERO · A1');
      expect(text()).toContain('BARGRUAS · Juan · ABC123');
    });

    it('sin pendientes lo dice; con filtro, lo dice distinto', async () => {
      await create();
      page.setTab('pending');
      http.expectOne((r) => r.url === '/api/transfers').flush([]);
      await settle();
      fixture.detectChanges();
      expect(text()).toContain(TRANSFER_COPY.emptyAll);
      page.setFilterLocation('l2');
      const request = http.expectOne((r) => r.url === '/api/transfers' && r.params.get('toLocationId') === 'l2');
      request.flush([]);
      await settle();
      fixture.detectChanges();
      expect(text()).toContain(TRANSFER_COPY.emptyFiltered);
    });

    it('resalta lo que lleva varios días sin confirmar', async () => {
      const old = new Date(Date.now() - 5 * 86_400_000).toISOString();
      await create([transfer({ sentAt: old })]);
      page.setTab('pending');
      http.expectOne((r) => r.url === '/api/transfers').flush([transfer({ sentAt: old })]);
      await settle();
      fixture.detectChanges();
      expect(text()).toContain('Hace 5 d');
      expect(daysSince(old)).toBe(5);
    });

    it('recibir: pide observaciones opcionales, confirma con POST y lo quita de la lista', async () => {
      await create([transfer()]);
      page.startReceive(transfer());
      page.receiveNotes.set(' todo bien ');
      const receiving = page.confirmReceive();
      const request = http.expectOne('/api/transfers/t1/receive');
      expect(request.request.method).toBe('POST');
      expect(request.request.body).toEqual({ notes: 'todo bien' });
      request.flush(transfer({ status: 'received' }));
      await receiving;
      expect(page.pending()).toEqual([]);
      expect(page.received()).toBe(TRANSFER_COPY.received('SEEDCHEV000000002'));
      expect(page.receivingId()).toBeNull();
    });

    it('sin observaciones manda null', async () => {
      await create([transfer()]);
      page.startReceive(transfer());
      const receiving = page.confirmReceive();
      const request = http.expectOne('/api/transfers/t1/receive');
      expect(request.request.body).toEqual({ notes: null });
      request.flush(transfer({ status: 'received' }));
      await receiving;
    });

    it('si el servidor rechaza (ya no estaba pendiente), deja el mensaje y la fila', async () => {
      await create([transfer()]);
      page.startReceive(transfer());
      const receiving = page.confirmReceive();
      http.expectOne('/api/transfers/t1/receive').flush({ message: 'Este traslado ya no está pendiente' }, { status: 409, statusText: 'x' });
      await receiving;
      expect(page.receiveError()).toBe('Este traslado ya no está pendiente');
      expect(page.pending()).toHaveLength(1);
      expect(page.receivingId()).toBe('t1');
    });

    it('no se cancela mientras confirma', async () => {
      await create([transfer()]);
      page.startReceive(transfer());
      const receiving = page.confirmReceive();
      page.cancelReceive();
      expect(page.receivingId()).toBe('t1');
      http.expectOne('/api/transfers/t1/receive').flush(transfer({ status: 'received' }));
      await receiving;
    });

    it('si falla la carga, lo dice y se puede reintentar', async () => {
      TestBed.configureTestingModule({ imports: [LocationTransferPage], providers: [provideHttpClient(), provideHttpClientTesting()] });
      http = TestBed.inject(HttpTestingController);
      fixture = TestBed.createComponent(LocationTransferPage);
      page = fixture.componentInstance;
      fixture.detectChanges();
      http.expectOne('/api/locations').flush([]);
      http.expectOne((r) => r.url === '/api/transfers').flush('x', { status: 500, statusText: 'x' });
      await settle();
      expect(page.pendingError()).toBe(TRANSFER_COPY.loadFailed);
      const retry = page.loadPending();
      http.expectOne((r) => r.url === '/api/transfers').flush([transfer()]);
      await retry;
      expect(page.pendingError()).toBeNull();
      expect(page.pendingCount()).toBe(1);
    });
  });

  describe('historial', () => {
    const all = [
      transfer({ id: 'a', status: 'received', receivedAt: new Date().toISOString(), receivedByEmail: 'luis@x.com', receiveNotes: 'Llegó con un rayón' }),
      transfer({ id: 'b', status: 'superseded', vin: 'SEEDCHEV000000009' }),
      transfer({ id: 'c', status: 'in_transit', vin: 'SEEDCHEV000000008' }),
    ];

    async function openHistory(list: VehicleTransfer[] = all) {
      await create();
      const opening = page.setTab('history');
      const req = http.expectOne((r) => r.url === '/api/transfers');
      expect(req.request.params.get('status')).toBe('all');
      expect(req.request.params.get('limit')).toBe('200');
      req.flush(list);
      await opening;
      await settle();
      fixture.detectChanges();
    }

    it('al abrir la pestaña trae todos los estados, y los muestra con su etiqueta', async () => {
      await openHistory();
      expect(page.history().length).toBe(3);
      expect(text()).toContain(TRANSFER_COPY.statusReceived);
      expect(text()).toContain(TRANSFER_COPY.statusSuperseded);
      expect(text()).toContain(TRANSFER_COPY.statusInTransit);
      expect(text()).toContain('TENJO → PARQUEADERO · A1');
      expect(text()).toContain(TRANSFER_COPY.receiveNote('Llegó con un rayón'));
      expect(text()).toContain(TRANSFER_COPY.supersededNote);
    });

    it('filtrar por estado, ubicación y VIN vuelve a pedir con esos filtros', async () => {
      await openHistory();
      const byStatus = page.setHistoryStatus('received');
      http.expectOne((r) => r.url === '/api/transfers' && r.params.get('status') === 'received').flush([all[0]]);
      await byStatus;
      const byLocation = page.setHistoryLocation('l2');
      http.expectOne((r) => r.params.get('status') === 'received' && r.params.get('locationId') === 'l2').flush([all[0]]);
      await byLocation;
      page.historySearch.set(' seedchev2 ');
      const searching = page.loadHistory();
      http.expectOne((r) => r.params.get('search') === 'seedchev2' && r.params.get('locationId') === 'l2').flush([]);
      await searching;
      fixture.detectChanges();
      expect(text()).toContain(TRANSFER_COPY.historyEmptyFiltered);
    });

    it('sin traslados lo dice; con error deja reintentar', async () => {
      await openHistory([]);
      expect(text()).toContain(TRANSFER_COPY.historyEmpty);
      const failing = page.loadHistory();
      http.expectOne((r) => r.url === '/api/transfers').flush('x', { status: 500, statusText: 'x' });
      await failing;
      expect(page.historyError()).toBe(TRANSFER_COPY.loadFailed);
    });

    it('si llega una respuesta vieja después de otra más nueva, se ignora', async () => {
      await openHistory();
      const slow = page.loadHistory();
      const fast = page.loadHistory();
      const [first, second] = http.match((r) => r.url === '/api/transfers');
      second.flush([all[0]]);
      await fast;
      first.flush(all);
      await slow;
      expect(page.history().length).toBe(1);
    });
  });
});
