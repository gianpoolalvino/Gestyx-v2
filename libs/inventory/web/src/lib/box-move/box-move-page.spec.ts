import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { Box, Location, Vehicle } from '@gestyx/contracts-inventory';
import { BOX_COPY } from './box-move-copy';
import { BoxMovePage } from './box-move-page';

const vehicle = (over: Partial<Vehicle> = {}): Vehicle => ({
  id: 'v1',
  vin: 'SEEDKIA0000000004',
  engineNumber: null,
  plate: null,
  brandCode: 'KIA',
  brand: 'KIA',
  model: 'SPORTAGE',
  modelCode: null,
  modelYear: 2024,
  mileage: 10,
  colorCode: null,
  color: 'ROJO',
  warehouseId: 'w1',
  locationId: 'l1',
  boxId: 'b1',
  syncedAt: null,
  ...over,
});
const box = (id: string, name: string, isActive = true): Box => ({ id, locationId: 'l1', name, isActive });
const location: Location = { id: 'l1', warehouseId: 'w1', dmsCode: '1', name: 'TENJO', isActive: true, syncedAt: null };
const settle = () => new Promise((resolve) => setTimeout(resolve));

describe('BoxMovePage', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<BoxMovePage>;
  let page: BoxMovePage;

  function create() {
    TestBed.configureTestingModule({ imports: [BoxMovePage], providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(BoxMovePage);
    page = fixture.componentInstance;
    fixture.detectChanges();
    http.expectOne('/api/locations').flush([location]);
  }
  /** Busca y deja elegido un vehículo con sus boxes. */
  async function withVehicle(v: Vehicle = vehicle(), boxes: Box[] = [box('b1', 'A1'), box('b2', 'A2'), box('b3', 'A3', false)]) {
    page.query.set('000004');
    const searching = page.search();
    http.expectOne((r) => r.url === '/api/vehicles' && r.params.get('search') === '000004').flush([v]);
    await settle();
    if (v.locationId) {
      http.expectOne((r) => r.url === '/api/boxes' && r.params.get('locationId') === v.locationId).flush(boxes);
    }
    await searching;
    await settle();
    fixture.detectChanges();
  }
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  beforeEach(() => create());
  afterEach(() => http.verify());

  it('un resultado único se elige solo y muestra ubicación y box actual', async () => {
    await withVehicle();
    expect(page.vehicle()?.id).toBe('v1');
    expect(page.locationName()).toBe('TENJO');
    expect(page.currentBoxName()).toBe('A1');
    expect(text()).toContain('TENJO');
  });

  it('muy corto: avisa y no busca', async () => {
    page.query.set('123');
    await page.search();
    expect(page.notice()).toBe(BOX_COPY.tooShort);
    http.expectNone('/api/vehicles');
  });

  it('sin resultados: lo dice', async () => {
    page.query.set('NOEXISTE');
    const searching = page.search();
    http.expectOne((r) => r.url === '/api/vehicles').flush([]);
    await searching;
    expect(page.notice()).toBe(BOX_COPY.notFound);
    expect(page.vehicle()).toBeNull();
  });

  it('varios resultados: se muestra la lista y se elige uno', async () => {
    page.query.set('000004');
    const searching = page.search();
    http.expectOne((r) => r.url === '/api/vehicles').flush([vehicle(), vehicle({ id: 'v2', vin: 'SEEDKIA1000000004' })]);
    await searching;
    fixture.detectChanges();
    expect(page.results()).toHaveLength(2);
    expect(page.notice()).toBe(BOX_COPY.pickOne(2));
    const picking = page.pick(page.results()[1]);
    http.expectOne((r) => r.url === '/api/boxes').flush([]);
    await picking;
    expect(page.vehicle()?.id).toBe('v2');
    expect(page.results()).toEqual([]);
  });

  it('si falla la búsqueda, lo dice', async () => {
    page.query.set('000004');
    const searching = page.search();
    http.expectOne((r) => r.url === '/api/vehicles').flush('x', { status: 500, statusText: 'x' });
    await searching;
    expect(page.notice()).toBe(BOX_COPY.searchFailed);
  });

  it('el box actual no se puede elegir; los inactivos no aparecen', async () => {
    await withVehicle();
    expect(page.availableBoxes().map((b) => b.name)).toEqual(['A1', 'A2']);
    page.choose('b1');
    expect(page.choice()).toBeUndefined();
    expect(page.canConfirm()).toBe(false);
  });

  it('elegir otro box habilita confirmar y manda PATCH con ese box', async () => {
    await withVehicle();
    page.choose('b2');
    expect(page.canConfirm()).toBe(true);
    expect(page.confirmLabel()).toBe(BOX_COPY.move('A2'));
    const saving = page.confirm();
    const request = http.expectOne('/api/vehicles/v1/box');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ boxId: 'b2' });
    request.flush(vehicle({ boxId: 'b2' }));
    await saving;
    expect(page.done()?.message).toBe(BOX_COPY.moved('SEEDKIA0000000004', 'A1', 'A2'));
    expect(page.vehicle()?.boxId).toBe('b2');
    expect(page.choice()).toBeUndefined();
  });

  it('«Sin box» manda null y solo se ofrece si tiene box', async () => {
    await withVehicle();
    page.choose(null);
    expect(page.confirmLabel()).toBe(BOX_COPY.moveToNone);
    const saving = page.confirm();
    const request = http.expectOne('/api/vehicles/v1/box');
    expect(request.request.body).toEqual({ boxId: null });
    request.flush(vehicle({ boxId: null }));
    await saving;
    expect(page.done()?.message).toContain('A1');
    expect(page.done()?.message).toContain(BOX_COPY.noBox);
  });

  it('sin box actual, «Sin box» no es un cambio', async () => {
    await withVehicle(vehicle({ boxId: null }));
    page.choose(null);
    expect(page.canConfirm()).toBe(false);
  });

  it('si el servidor rechaza, deja el mensaje y se puede reintentar', async () => {
    await withVehicle();
    page.choose('b2');
    const saving = page.confirm();
    http.expectOne('/api/vehicles/v1/box').flush({ message: 'El box no pertenece a la ubicación donde está el vehículo' }, { status: 400, statusText: 'x' });
    await saving;
    expect(page.error()).toBe('El box no pertenece a la ubicación donde está el vehículo');
    expect(page.done()).toBeNull();
    expect(page.saving()).toBe(false);
    expect(page.canConfirm()).toBe(true);
  });

  it('un vehículo sin ubicación no pide boxes y lo explica', async () => {
    await withVehicle(vehicle({ locationId: null, boxId: null }));
    expect(text()).toContain(BOX_COPY.noLocation);
  });

  it('una ubicación sin boxes activos lo explica', async () => {
    await withVehicle(vehicle(), [box('b3', 'X', false)]);
    expect(text()).toContain(BOX_COPY.noBoxesInLocation);
  });

  it('si fallan los boxes, se puede reintentar', async () => {
    page.query.set('000004');
    const searching = page.search();
    http.expectOne((r) => r.url === '/api/vehicles').flush([vehicle()]);
    await settle();
    http.expectOne((r) => r.url === '/api/boxes').flush('x', { status: 500, statusText: 'x' });
    await searching;
    await settle();
    fixture.detectChanges();
    expect(page.boxesError()).toBe(BOX_COPY.boxesFailed);
    const retrying = page.loadBoxes();
    http.expectOne((r) => r.url === '/api/boxes').flush([box('b1', 'A1'), box('b2', 'A2')]);
    await retrying;
    expect(page.boxesError()).toBeNull();
    expect(page.availableBoxes()).toHaveLength(2);
  });

  it('«Mover otro vehículo» vuelve a la búsqueda limpia', async () => {
    await withVehicle();
    page.choose('b2');
    const saving = page.confirm();
    http.expectOne('/api/vehicles/v1/box').flush(vehicle({ boxId: 'b2' }));
    await saving;
    page.reset();
    expect(page.vehicle()).toBeNull();
    expect(page.done()).toBeNull();
    expect(page.query()).toBe('');
  });

  it('un VIN escaneado se busca', async () => {
    page.onScanned(' seedkia0000000004 ');
    http.expectOne((r) => r.url === '/api/vehicles' && r.params.get('search') === 'SEEDKIA0000000004').flush([]);
    await settle();
    expect(page.scanning()).toBe(false);
    expect(page.query()).toBe('SEEDKIA0000000004');
  });
});
