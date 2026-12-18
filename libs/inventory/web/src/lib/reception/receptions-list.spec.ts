import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { LIST_COPY } from './reception-copy';
import { Chip, LIST_LIMIT, NEW_ENTRY_PATH, RECEPTION_DETAIL_PATH, ReceptionsList } from './receptions-list';
import { MIN_DATE, startOfDay } from './reception-view';

const item = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  arrivalId: `a-${id}`,
  vehicleId: `v-${id}`,
  locationId: 'l1',
  boxId: null,
  status: 'completed',
  completedAt: null,
  deliveryNoteId: null,
  mileage: null,
  receivedByEmail: null,
  receivedAt: new Date().toISOString(),
  notes: null,
  vin: `LZWADAGA6VB05061${id}`,
  plate: null,
  brand: 'CHEVROLET',
  model: 'GROOVE',
  color: 'ROJO',
  warehouseId: 'w1',
  warehouseName: 'DEMOS CHEVROLET',
  locationName: 'AV 68',
  boxName: null,
  ...over,
});
const summary = { receivedSince: 2, inProgress: 1, pendingArrivals: 6, needsReview: 1 };
const settle = () => new Promise((resolve) => setTimeout(resolve));

describe('ReceptionsList', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<ReceptionsList>;
  let desk: ReceptionsList;

  /** Abre la pantalla y responde lo que pide al cargar: la lista de hoy y las cifras. */
  async function open(rows: unknown[] = [item('1'), item('2', { brand: 'KIA', warehouseId: 'w2', warehouseName: 'DEMOS KIA', status: 'in_progress' })]) {
    TestBed.configureTestingModule({ imports: [ReceptionsList], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ReceptionsList);
    desk = fixture.componentInstance;
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/receptions').flush(rows);
    http.expectOne((r) => r.url === '/api/receptions/summary').flush(summary);
    await settle();
    fixture.detectChanges();
  }

  afterEach(() => http.verify());

  it('al abrir pide los ingresos de hoy (cualquier estado) y las cifras', async () => {
    TestBed.configureTestingModule({ imports: [ReceptionsList], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ReceptionsList);
    fixture.detectChanges();
    const list = http.expectOne((r) => r.url === '/api/receptions');
    const today = startOfDay(new Date());
    expect(list.request.params.get('status')).toBe('all');
    expect(list.request.params.get('from')).toBe(today.toISOString());
    expect(list.request.params.get('to')).toBe(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1).toISOString());
    const cards = http.expectOne((r) => r.url === '/api/receptions/summary');
    expect(cards.request.params.get('since')).toBe(today.toISOString());
    list.flush([]);
    cards.flush(summary);
  });

  it('muestra las tarjetas y las filas', async () => {
    await open();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain(LIST_COPY.cardReceivedToday);
    expect(desk.summary()).toEqual(summary);
    expect(fixture.nativeElement.querySelectorAll('tbody tr').length).toBe(2);
    expect(text).toContain('En registro');
    expect(text).toContain('Registrado');
  });

  it('las opciones de marca y bodega salen de lo que hay en la lista', async () => {
    await open();
    expect(desk.brands()).toEqual(['CHEVROLET', 'KIA']);
    expect(desk.warehouses().map((w) => w.name)).toEqual(['DEMOS CHEVROLET', 'DEMOS KIA']);
  });

  it('los filtros se suman, aparecen como etiquetas y se pueden quitar', async () => {
    await open();
    desk.setFilter('brands', ['KIA']);
    desk.setFilter('status', 'in_progress');
    expect(desk.visible().map((r) => r.id)).toEqual(['2']);
    expect(desk.chips().map((c) => c.label)).toEqual(['Estado: En registro', 'Marca: KIA']);

    desk.removeChip(desk.chips()[1]);
    expect(desk.filters().brands).toEqual([]);
    desk.removeChip(desk.chips()[0]);
    expect(desk.filters().status).toBe('all');
    expect(desk.chips()).toEqual([]);
  });

  it('se pueden elegir varias marcas y varias bodegas, y cada una tiene su etiqueta', async () => {
    await open();
    desk.setFilter('brands', ['KIA', 'CHEVROLET']);
    desk.setFilter('warehouseIds', ['w1', 'w2']);
    expect(desk.visible().map((r) => r.id)).toEqual(['1', '2']);
    expect(desk.chips().map((c) => c.label)).toEqual(['Marca: KIA', 'Marca: CHEVROLET', 'Bodega: DEMOS CHEVROLET', 'Bodega: DEMOS KIA']);

    // quitar una sola deja las otras
    desk.removeChip(desk.chips()[0]);
    expect(desk.filters().brands).toEqual(['CHEVROLET']);
    desk.removeChip(desk.chips().find((c) => c.key === 'warehouse' && c.value === 'w1') as Chip);
    expect(desk.filters().warehouseIds).toEqual(['w2']);
    expect(desk.visible()).toEqual([]); // CHEVROLET en la bodega de KIA: ninguna
  });

  it('«Restablecer todo» limpia los filtros', async () => {
    await open();
    desk.setFilter('search', 'kia');
    desk.setFilter('warehouseIds', ['w2']);
    expect(desk.chips().length).toBe(2);
    desk.resetAll();
    expect(desk.visible().length).toBe(2);
    expect(desk.chips()).toEqual([]);
  });

  it('con un solo clic en el selector de fechas todavía no vuelve a pedir; con el rango completo, sí', async () => {
    await open();
    const from = new Date(2026, 11, 10, 15);
    const to = new Date(2026, 11, 12, 9);
    desk.onRange([from]);
    http.expectNone('/api/receptions');

    desk.onRange([from, to]);
    const list = http.expectOne((r) => r.url === '/api/receptions');
    expect(list.request.params.get('from')).toBe(new Date(2026, 11, 10).toISOString());
    expect(list.request.params.get('to')).toBe(new Date(2026, 11, 13).toISOString());
    expect(desk.chips().map((c) => c.key)).toEqual(['date']);
    list.flush([]);
    http.expectOne((r) => r.url === '/api/receptions/summary').flush(summary);
  });

  it('quitar la etiqueta de fechas vuelve a hoy', async () => {
    await open();
    desk.onRange([new Date(2026, 11, 10), new Date(2026, 11, 12)]);
    http.expectOne((r) => r.url === '/api/receptions').flush([]);
    http.expectOne((r) => r.url === '/api/receptions/summary').flush(summary);
    desk.removeChip(desk.chips()[0]);
    expect(desk.isToday()).toBe(true);
    http.expectOne((r) => r.url === '/api/receptions').flush([]);
    http.expectOne((r) => r.url === '/api/receptions/summary').flush(summary);
  });

  it('si falla la carga avisa con un mensaje que dice qué hacer', async () => {
    TestBed.configureTestingModule({ imports: [ReceptionsList], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ReceptionsList);
    desk = fixture.componentInstance;
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/receptions').error(new ProgressEvent('error'));
    http.expectOne((r) => r.url === '/api/receptions/summary').flush(summary);
    await settle();
    expect(desk.loadError()).toBe(LIST_COPY.loadError);
    expect(desk.loading()).toBe(false);
  });

  it('avisa cuando llegan tantos ingresos como el tope, porque puede haber más', async () => {
    const many = Array.from({ length: LIST_LIMIT }, (_, i) => item(String(i)));
    await open(many);
    expect(desk.limitReached()).toBe(true);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('solo mostramos los más recientes');
  });

  it('con menos del tope no avisa', async () => {
    await open();
    expect(desk.limitReached()).toBe(false);
  });

  it('el selector de fechas llega hasta 2015 y no deja días futuros', async () => {
    await open();
    expect(desk['minDate']).toEqual(MIN_DATE);
    expect(desk['minDate'].getFullYear()).toBe(2015);
    expect(desk['maxDate'].getTime()).toBeLessThanOrEqual(Date.now());
  });

  it('muestra la paginación aunque haya pocas filas', async () => {
    await open();
    expect((fixture.nativeElement as HTMLElement).querySelector('p-paginator, .p-paginator')).not.toBeNull();
  });

  it('en pantallas chicas los filtros se abren y cierran con el botón', async () => {
    await open();
    expect(desk.filtersOpen()).toBe(false);
    desk.filtersOpen.set(true);
    expect(desk.filtersOpen()).toBe(true);
  });

  it('«Nuevo ingreso» lleva a la pantalla completa de registro', async () => {
    await open();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    desk.openNew();
    expect(navigate).toHaveBeenCalledWith([NEW_ENTRY_PATH]);
    expect(NEW_ENTRY_PATH).toBe('/inventario/ingreso/nuevo');
  });

  it('la tabla trae la columna «Acciones» con un ojito por fila que abre ese ingreso', async () => {
    await open();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain(LIST_COPY.colActions);
    const eyes = Array.from(root.querySelectorAll<HTMLElement>('tbody button')).filter((b) => b.getAttribute('aria-label')?.startsWith(LIST_COPY.viewVehicle));
    expect(eyes).toHaveLength(2);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    eyes[0].click();
    expect(navigate).toHaveBeenCalledWith([RECEPTION_DETAIL_PATH, '1']);
    expect(RECEPTION_DETAIL_PATH).toBe('/inventario/ingreso');
  });
});
