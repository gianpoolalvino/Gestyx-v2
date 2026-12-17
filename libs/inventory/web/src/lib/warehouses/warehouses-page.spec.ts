import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { WarehousesPage } from './warehouses-page';

describe('WarehousesPage', () => {
  beforeAll(() => {
    // jsdom no trae matchMedia y el menú de PrimeNG lo necesita.
    window.matchMedia ??= ((query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
      onchange: null,
    })) as unknown as typeof window.matchMedia;
  });

  it('carga las bodegas al abrirse', async () => {
    TestBed.configureTestingModule({
      imports: [WarehousesPage],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(WarehousesPage);
    fixture.detectChanges();

    http.expectOne('/api/warehouses').flush([
      { id: 'a', dmsId: '1000', name: 'Bodega 1000', isActive: true, syncedAt: null },
    ]);
    http.expectOne('/api/locations').flush([
      { id: 'l1', warehouseId: 'a', dmsCode: '1', name: 'Parqueadero', isActive: true, syncedAt: null },
    ]);
    http.expectOne('/api/boxes').flush([]);
    http.expectOne('/api/sync-runs/latest').flush([]);
    await new Promise((resolve) => setTimeout(resolve));

    const page = fixture.componentInstance;
    expect(page.warehouses()).toHaveLength(1);
    expect(page.countByWarehouse().get('a')).toBe(1);
    expect(page.selected()?.dmsId).toBe('1000');
    http.verify();
  });

  it('en celular empieza en las bodegas y al elegir una pasa a sus ubicaciones', async () => {
    TestBed.configureTestingModule({
      imports: [WarehousesPage],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(WarehousesPage);
    fixture.detectChanges();
    http.expectOne('/api/warehouses').flush([
      { id: 'a', dmsId: '1000', name: 'Bodega 1000', isActive: true, syncedAt: null },
      { id: 'b', dmsId: '2000', name: 'Bodega 2000', isActive: true, syncedAt: null },
    ]);
    http.expectOne('/api/locations').flush([]);
    http.expectOne('/api/boxes').flush([]);
    http.expectOne('/api/sync-runs/latest').flush([]);
    await new Promise((resolve) => setTimeout(resolve));

    const page = fixture.componentInstance;
    expect(page.mobileTab()).toBe('warehouses');
    page.select(page.warehouses()[1]);
    expect(page.mobileTab()).toBe('locations');
    expect(page.selected()?.dmsId).toBe('2000');
    page.mobileTab.set('warehouses'); // botón «← Bodegas»
    expect(page.mobileTab()).toBe('warehouses');
    http.verify();
  });
});
