import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import type { ReceptionDetail } from '@gestyx/contracts-inventory';
import { DETAIL_COPY } from './reception-copy';
import { ReceptionDetailPage, arrivedInDetail } from './reception-detail-page';

const detail = (over: Partial<ReceptionDetail> = {}): ReceptionDetail => ({
  id: 'r1',
  arrivalId: 'a1',
  vehicleId: 'v1',
  locationId: 'l1',
  boxId: null,
  status: 'completed',
  completedAt: '2026-12-18T19:22:00.000Z',
  deliveryNoteId: 'd1',
  mileage: 15,
  receivedByEmail: null,
  receivedAt: '2026-12-18T19:19:00.000Z',
  notes: 'rayón leve',
  checklist: { version: 1, items: { jack: true, wipers: false }, keyCopies: 2, otherAccessories: 'cubre asientos' },
  vin: 'SEEDCHEV000000001',
  plate: 'SDA-102',
  brand: 'CHEVROLET',
  model: 'COLORADO 2.8 4X4',
  color: 'ROJO',
  engineNumber: 'MOT123',
  modelYear: 2024,
  warehouseId: 'w1',
  warehouseName: 'VEHICULOS NUEVOS GM BTA',
  locationName: 'TENJO',
  boxName: null,
  deliveryNote: {
    id: 'd1',
    number: 'T001-000999',
    fileName: null,
    fileMime: null,
    hasFile: false,
    uploadedByEmail: null,
    createdAt: '2026-12-18T19:22:00.000Z',
    vehicles: [
      { receptionId: 'r1', vin: 'SEEDCHEV000000001', brand: 'CHEVROLET', model: 'COLORADO' },
      { receptionId: 'r2', vin: 'SEEDCHEV000000002', brand: 'CHEVROLET', model: 'COLORADO' },
    ],
  },
  events: [{ id: 'e1', type: 'received', occurredAt: '2026-12-18T19:19:00.000Z', actorEmail: null, fromLocationName: null, fromBoxName: null, toLocationName: 'TENJO', toBoxName: null, notes: null }],
  ...over,
});
const settle = () => new Promise((resolve) => setTimeout(resolve));

describe('ReceptionDetailPage', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<ReceptionDetailPage>;
  let page: ReceptionDetailPage;
  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  async function open(body: ReceptionDetail | null = detail(), status = 200) {
    params = new BehaviorSubject(convertToParamMap({ id: 'r1' }));
    TestBed.configureTestingModule({
      imports: [ReceptionDetailPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), { provide: ActivatedRoute, useValue: { paramMap: params } }],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ReceptionDetailPage);
    page = fixture.componentInstance;
    fixture.detectChanges();
    const request = http.expectOne('/api/receptions/r1');
    if (status === 200) {
      request.flush(body);
    } else {
      request.flush({ message: 'No existe esa recepción' }, { status, statusText: 'x' });
    }
    await settle();
    fixture.detectChanges();
  }
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  afterEach(() => http.verify());

  it('pide el ingreso por el id de la ruta y muestra el vehículo, dónde quedó y las observaciones', async () => {
    await open();
    expect(text()).toContain('CHEVROLET');
    expect(text()).toContain('COLORADO 2.8 4X4');
    expect(text()).toContain('VEHICULOS NUEVOS GM BTA');
    expect(text()).toContain('TENJO');
    expect(text()).toContain('15 km');
    expect(text()).toContain('MOT123');
    expect(text()).toContain('rayón leve');
    expect(text()).toContain(DETAIL_COPY.statusCompleted);
  });

  it('muestra la guía con todos los vehículos que vinieron en ella y marca cuál es este', async () => {
    await open();
    expect(text()).toContain('T001-000999');
    expect(text()).toContain(DETAIL_COPY.guideVehicles(2));
    expect(text()).toContain('000002');
    expect(text()).toContain(DETAIL_COPY.guideThisOne);
    expect(text()).toContain(DETAIL_COPY.guideFileMissing); // «Sin archivo de guía adjunto»
    expect(text()).not.toContain('servicio de archivos'); // nada técnico a la vista
  });

  it('desde la guía se puede abrir el otro vehículo', async () => {
    await open();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const card = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('button')).find((b) => b.getAttribute('aria-label')?.includes('SEEDCHEV000000002'));
    expect(card).toBeTruthy();
    card?.click();
    expect(navigate).toHaveBeenCalledWith(['/inventario/ingreso', 'r2']);
  });

  it('sin guía lo dice', async () => {
    await open(detail({ deliveryNote: null, deliveryNoteId: null }));
    expect(text()).toContain(DETAIL_COPY.noGuide);
  });

  it('el checklist: cuenta lo presente (marcados + llaves), dice cuántas llaves y qué falta, y muestra los otros accesorios', async () => {
    await open();
    expect(page.arrived()).toBe(2); // gata + llaves
    expect(text()).toContain(DETAIL_COPY.checklistSummary(2, 12));
    expect(text()).toContain(DETAIL_COPY.keysSummary(2));
    expect(page.missing()).toEqual(['Plumillas']); // lo marcado como «no llegó»
    expect(text()).toContain(DETAIL_COPY.missingSummary(['Plumillas']));
    expect(text()).toContain(DETAIL_COPY.checklistMissing);
    expect(text()).toContain('Gata');
    expect(text()).toContain('cubre asientos');
  });

  it('si no falta nada lo dice; con 0 copias de llaves, «Llaves» figura como faltante', async () => {
    await open(detail({ checklist: { version: 1, items: { jack: true }, keyCopies: 3, otherAccessories: null } }));
    expect(page.missing()).toEqual([]);
    expect(text()).toContain(DETAIL_COPY.allPresent);
    const again = page.load('r1');
    http.expectOne('/api/receptions/r1').flush(detail({ checklist: { version: 1, items: { jack: true }, keyCopies: 0, otherAccessories: null } }));
    await again;
    expect(page.missing()).toEqual([DETAIL_COPY.keysName]);
  });

  it('el encabezado dice quién lo ingresó y cuándo, y trae el panel de fotos que aún no se guardan', async () => {
    await open(detail({ receivedByEmail: 'ana@x.com' }));
    expect(text()).toContain('por ana@x.com');
    expect(text()).toContain('Ingresado el');
    expect(text()).toContain(DETAIL_COPY.photosNone);
    expect(text()).not.toContain('servicio de archivos');
  });

  it('sin caja ni quien lo registró, lo dice con palabras (no con un guion)', async () => {
    await open();
    expect(text()).toContain(DETAIL_COPY.noBoxValue);
    expect(text()).toContain(DETAIL_COPY.notRecorded);
  });

  it('el N.º de guía aparece una sola vez como dato (en la tarjeta de la guía, no en Recepción)', async () => {
    await open();
    const dts = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('dt')).map((e) => e.textContent?.trim());
    expect(dts).not.toContain(DETAIL_COPY.guideNumber);
    expect(text().match(/T001-000999/g)?.length).toBe(2); // el número y su aparición en el historial
  });

  it('un solo formato de fecha: «18 dic 2026, 14:19»; ya no hay «Cerrado» suelto en Recepción', async () => {
    await open();
    expect(text()).toMatch(/\d{2} [a-zé]{3,4}\.? 2026, \d{2}:\d{2}/);
    expect(text()).not.toMatch(/\d{2}\/\d{2}\/2026/);
    const dts = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('dt')).map((e) => e.textContent?.trim());
    expect(dts).not.toContain('Cerrado');
  });

  it('el historial suma checklist, guía y cierre al diario, en orden de hora', async () => {
    await open();
    const steps = page.timeline().map((entry) => entry.id);
    expect(steps).toEqual(['e1', 'checklist', 'guide', 'closed']);
    expect(text()).toContain(DETAIL_COPY.historyChecklist(2, 12, ['Plumillas']));
    expect(text()).toContain(DETAIL_COPY.historyGuide('T001-000999'));
    expect(text()).toContain(DETAIL_COPY.historyClosed);
  });

  it('sin checklist, sin guía y sin cerrar, el historial es solo el diario', async () => {
    await open(detail({ checklist: null, deliveryNote: null, deliveryNoteId: null, completedAt: null, status: 'in_progress' }));
    expect(page.timeline().map((entry) => entry.id)).toEqual(['e1']);
  });

  it('en la guía, el vehículo actual va marcado y el otro es una tarjeta que se puede pulsar entera', async () => {
    await open();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('[aria-current="true"]')?.textContent).toContain(DETAIL_COPY.guideThisOne);
    const card = root.querySelector<HTMLElement>('button[aria-label="' + DETAIL_COPY.guideOpen + ' SEEDCHEV000000002"]');
    expect(card?.textContent).toContain('000002'); // la tarjeta tiene el VIN: pulsar en cualquier parte abre
  });

  it('sin checklist lo dice, sin contador', async () => {
    await open(detail({ checklist: null }));
    expect(text()).toContain(DETAIL_COPY.checklistNone);
    expect(page.arrived()).toBe(0);
  });

  it('el historial cuenta lo que pasó', async () => {
    await open(
      detail({
        events: [
          { id: 'e1', type: 'received', occurredAt: '2026-12-18T19:19:00.000Z', actorEmail: 'ana@x.com', fromLocationName: null, fromBoxName: null, toLocationName: 'TENJO', toBoxName: 'Box 1', notes: null },
          { id: 'e2', type: 'box_changed', occurredAt: '2026-12-18T20:00:00.000Z', actorEmail: null, fromLocationName: null, fromBoxName: 'Box 1', toLocationName: null, toBoxName: null, notes: null },
        ],
      }),
    );
    expect(text()).toContain(DETAIL_COPY.eventReceived('TENJO · Box 1'));
    expect(text()).toContain(DETAIL_COPY.by('ana@x.com'));
    expect(text()).toContain(DETAIL_COPY.eventBox('Box 1', DETAIL_COPY.noBox));
  });

  it('un traslado dice de dónde salió y adónde fue', async () => {
    await open(
      detail({
        events: [{ id: 'e3', type: 'transfer_sent', occurredAt: '2026-12-18T21:00:00.000Z', actorEmail: null, fromLocationName: 'TENJO', fromBoxName: 'Box 1', toLocationName: 'PARQUEADERO', toBoxName: null, notes: null }],
      }),
    );
    expect(text()).toContain(DETAIL_COPY.eventTransferSent('TENJO · Box 1', 'PARQUEADERO'));
  });

  it('si el ingreso no existe, lo dice', async () => {
    await open(null, 404);
    expect(page.notFound()).toBe(true);
    expect(text()).toContain(DETAIL_COPY.notFound);
  });

  it('si falla la carga, lo dice y se puede reintentar', async () => {
    await open(null, 500);
    expect(page.error()).toBeTruthy();
    const retry = page.load();
    http.expectOne('/api/receptions/r1').flush(detail());
    await retry;
    expect(page.detail()?.vin).toBe('SEEDCHEV000000001');
    expect(page.error()).toBeNull();
  });

  it('al cambiar de ingreso en la misma pantalla carga el nuevo y ignora una respuesta vieja', async () => {
    await open();
    params.next(convertToParamMap({ id: 'r2' }));
    http.expectOne('/api/receptions/r2').flush(detail({ id: 'r2', vin: 'SEEDCHEV000000002' }));
    await settle();
    expect(page.detail()?.vin).toBe('SEEDCHEV000000002');
  });

  describe('corregir datos', () => {
    it('al abrir, la ventana trae lo que hay hoy', async () => {
      await open();
      page.openEdit();
      expect(page.editing()).toBe(true);
      expect(page.editMileage()).toBe('15');
      expect(page.editNotes()).toBe('rayón leve');
      expect(page.editChecklist()).toEqual({ items: { jack: true }, keyCopies: '2', otherAccessories: 'cubre asientos' }); // «no llegó» se vuelve a mostrar sin marcar
    });

    it('«Corregir datos» y «Completar ahora» abren la ventana', async () => {
      await open(detail({ checklist: null }));
      const links = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).filter((b) => [DETAIL_COPY.edit, DETAIL_COPY.completeChecklist].some((t) => b.textContent?.includes(t)));
      expect(links.map((b) => b.textContent?.trim())).toEqual([expect.stringContaining(DETAIL_COPY.edit), DETAIL_COPY.completeChecklist]);
      links[1].click();
      expect(page.editing()).toBe(true);
      expect(page.editChecklist()).toEqual({ items: {}, keyCopies: '', otherAccessories: '' });
    });

    it('guarda con PATCH, muestra el ingreso al día y cierra la ventana', async () => {
      await open();
      page.openEdit();
      page.editMileage.set('120');
      page.editNotes.set('  golpe  ');
      page.editChecklist.set({ items: { jack: true, wipers: true }, keyCopies: '3', otherAccessories: '' });
      const saved = page.saveEdit();
      const request = http.expectOne('/api/receptions/r1');
      expect(request.request.method).toBe('PATCH');
      expect(request.request.body).toEqual({
        mileage: 120,
        notes: 'golpe',
        checklist: { version: 1, items: expect.objectContaining({ jack: true, wipers: true, jackHandle: false }), keyCopies: 3, otherAccessories: null },
      });
      request.flush(detail({ mileage: 120, notes: 'golpe' }));
      await saved;
      expect(page.editing()).toBe(false);
      expect(page.saving()).toBe(false);
      expect(page.detail()?.mileage).toBe(120);
    });

    it('vaciar los campos manda null para borrarlos', async () => {
      await open();
      page.openEdit();
      page.editMileage.set('');
      page.editNotes.set('   ');
      page.editChecklist.set({ items: {}, keyCopies: '', otherAccessories: '' });
      const saved = page.saveEdit();
      const request = http.expectOne('/api/receptions/r1');
      expect(request.request.body).toEqual({ mileage: null, notes: null, checklist: null });
      request.flush(detail({ mileage: null, notes: null, checklist: null }));
      await saved;
    });

    it('un kilometraje con letras no se puede guardar y no pide nada', async () => {
      await open();
      page.openEdit();
      page.editMileage.set('12a');
      expect(page.editCanSave()).toBe(false);
      await page.saveEdit();
      http.expectNone('/api/receptions/r1');
    });

    it('si el servidor rechaza, la ventana sigue abierta con el mensaje y se puede reintentar', async () => {
      await open();
      page.openEdit();
      page.editMileage.set('120');
      const saved = page.saveEdit();
      http.expectOne('/api/receptions/r1').flush({ message: 'El checklist no es válido', code: 'invalid_checklist' }, { status: 400, statusText: 'x' });
      await saved;
      expect(page.editing()).toBe(true);
      expect(page.editError()).toBeTruthy();
      expect(page.saving()).toBe(false);
      expect(page.editCanSave()).toBe(true);
    });

    it('no se cierra mientras guarda', async () => {
      await open();
      page.openEdit();
      const saved = page.saveEdit();
      page.closeEdit();
      expect(page.editing()).toBe(true);
      http.expectOne('/api/receptions/r1').flush(detail());
      await saved;
      expect(page.editing()).toBe(false);
    });

    it('en el historial, una corrección se llama «Datos corregidos» y muestra qué se corrigió', async () => {
      await open(detail({ events: [...detail().events, { id: 'e2', type: 'reception_edited', occurredAt: '2026-12-18T20:00:00.000Z', actorEmail: 'ana@x.com', fromLocationName: null, fromBoxName: null, toLocationName: null, toBoxName: null, notes: 'Corregido: kilometraje (9 → 120)' }] }));
      expect(text()).toContain(DETAIL_COPY.eventEdited);
      expect(text()).toContain('Corregido: kilometraje (9 → 120)');
    });
  });

  it('arrivedInDetail: sin checklist 0; 0 copias de llaves no cuentan', () => {
    expect(arrivedInDetail(detail({ checklist: null }))).toBe(0);
    expect(arrivedInDetail(detail({ checklist: { version: 1, items: { jack: true }, keyCopies: 0, otherAccessories: null } }))).toBe(1);
  });
});
