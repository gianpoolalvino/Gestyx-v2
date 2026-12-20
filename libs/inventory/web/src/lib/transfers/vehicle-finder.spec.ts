import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { Vehicle } from '@gestyx/contracts-inventory';
import { TRANSFER_COPY } from './transfer-copy';
import { VehicleFinder } from './vehicle-finder';

const vehicle = (id: string, vin: string): Vehicle => ({
  id, vin, engineNumber: null, plate: null, brandCode: 'K', brand: 'KIA', model: 'X', modelCode: null, modelYear: 2024, mileage: null, colorCode: null, color: null,
  warehouseId: 'w1', locationId: 'l1', boxId: null, syncedAt: null,
});
const settle = () => new Promise((resolve) => setTimeout(resolve));

describe('VehicleFinder', () => {
  let http: HttpTestingController;
  let finder: VehicleFinder;
  let picked: Vehicle[];

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [VehicleFinder], providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(VehicleFinder);
    finder = fixture.componentInstance;
    picked = [];
    finder.picked.subscribe((v) => picked.push(v));
  });
  afterEach(() => http.verify());

  it('muy corto: avisa y no busca', async () => {
    finder.query.set('123');
    await finder.search();
    expect(finder.notice()).toBe(TRANSFER_COPY.tooShort);
    http.expectNone('/api/vehicles');
  });

  it('un resultado único se elige solo', async () => {
    finder.query.set(' 000004 ');
    const searching = finder.search();
    http.expectOne((r) => r.url === '/api/vehicles' && r.params.get('search') === '000004').flush([vehicle('v1', 'SEEDKIA0000000004')]);
    await searching;
    expect(picked.map((v) => v.id)).toEqual(['v1']);
  });

  it('tras elegir, la búsqueda queda limpia para buscar el siguiente', async () => {
    finder.query.set('000004');
    const searching = finder.search();
    http.expectOne((r) => r.url === '/api/vehicles').flush([vehicle('v1', 'SEEDKIA0000000004')]);
    await searching;
    expect(finder.query()).toBe('');
    expect(finder.results()).toEqual([]);
    expect(finder.notice()).toBeNull();
  });

  it('elegir de la lista también limpia la búsqueda', async () => {
    finder.query.set('000000');
    const searching = finder.search();
    http.expectOne((r) => r.url === '/api/vehicles').flush([vehicle('v1', 'SEEDKIA0000000004'), vehicle('v2', 'SEEDKIA0000000005')]);
    await searching;
    finder.pick(finder.results()[1]);
    expect(picked.map((v) => v.id)).toEqual(['v2']);
    expect(finder.results()).toEqual([]);
    expect(finder.query()).toBe('');
  });

  it('varios resultados: muestra la lista y no elige', async () => {
    finder.query.set('000004');
    const searching = finder.search();
    http.expectOne((r) => r.url === '/api/vehicles').flush([vehicle('v1', 'A0000000004'), vehicle('v2', 'B0000000004')]);
    await searching;
    expect(finder.results()).toHaveLength(2);
    expect(finder.notice()).toBe(TRANSFER_COPY.pickOne(2));
    expect(picked).toEqual([]);
  });

  it('sin resultados y con error: lo dicen', async () => {
    finder.query.set('NOEXISTE');
    const first = finder.search();
    http.expectOne((r) => r.url === '/api/vehicles').flush([]);
    await first;
    expect(finder.notice()).toBe(TRANSFER_COPY.notFound);
    const second = finder.search();
    http.expectOne((r) => r.url === '/api/vehicles').flush('x', { status: 500, statusText: 'x' });
    await second;
    expect(finder.notice()).toBe(TRANSFER_COPY.searchFailed);
  });

  it('un VIN escaneado se limpia y se busca', async () => {
    finder.onScanned(' seedkia0000000004 ');
    http.expectOne((r) => r.url === '/api/vehicles' && r.params.get('search') === 'SEEDKIA0000000004').flush([]);
    await settle();
    expect(finder.scanning()).toBe(false);
    expect(finder.query()).toBe('SEEDKIA0000000004');
  });
});
