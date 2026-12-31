import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import type { Arrival } from '@gestyx/contracts-inventory';
import { GuideReadError, GuideReader } from './guide-reader';
import { COPY, ENTRY_COPY } from './reception-copy';
import { NewEntryPage } from './new-entry-page';

const warehouse = { id: 'w1', dmsId: '1000', name: 'Bodega 1000', isActive: true, syncedAt: null };
const location = (id: string, dmsCode: string, name: string) => ({ id, warehouseId: 'w1', dmsCode, name, isActive: true, syncedAt: null });
const box = (id: string, locationId: string, name: string) => ({ id, locationId, name, isActive: true });
const arrival = (id = 'a1', overrides: Partial<Arrival> = {}): Arrival => ({
  id,
  vin: `LZWADAGA9PF01281${id.slice(-1)}`,
  engineNumber: null,
  plate: null,
  brandCode: '28',
  brand: 'Chevrolet',
  modelCode: null,
  model: 'Groove 1.5',
  modelYear: 2023,
  mileage: 12,
  colorCode: null,
  color: 'Rojo',
  warehouseDmsId: '1000',
  locationDmsCode: '2',
  status: 'pending',
  reviewReason: null,
  detectedAt: '2026-12-18T10:00:00Z',
  lastSeenAt: '2026-12-18T10:00:00Z',
  ...overrides,
});
const reception = (id = 'r1', arrivalId = 'a1') => ({
  id, arrivalId, vehicleId: 'v1', locationId: 'l2', boxId: 'b1', status: 'in_progress', completedAt: null, deliveryNoteId: 'n1',
  mileage: 15, receivedByEmail: null, receivedAt: '2026-12-18T10:30:00Z', notes: null,
});
const openItem = (id: string) => ({ ...reception(id), vin: `LZWADAGA9PF0128${id}`, plate: null, brand: 'KIA', model: 'Soul', color: null, warehouseId: 'w1', warehouseName: 'Bodega 1000', locationName: 'Tenjo', boxName: null });

/** Deja que las promesas pendientes (las respuestas simuladas de la API) se resuelvan. */
const settle = () => new Promise((resolve) => setTimeout(resolve));

describe('NewEntryPage', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<NewEntryPage>;
  let page: NewEntryPage;
  /** Lo que hará el lector de la guía en cada prueba (un sustituto simple: con `vi.fn` los rechazos se marcan como no manejados). */
  let readerImpl: () => Promise<string[]> = async () => [];
  const readVins = {
    mockResolvedValue: (vins: string[]) => (readerImpl = async () => vins),
    mockResolvedValueOnce: (vins: string[]) => (nextReads.push(async () => vins)),
    mockReturnValue: (promise: Promise<string[]>) => (readerImpl = () => promise),
    mockReturnValueOnce: (promise: Promise<string[]>) => (nextReads.push(() => promise)),
    mockImplementation: (impl: () => Promise<string[]>) => (readerImpl = impl),
    reset: () => {
      readerImpl = async () => [];
      nextReads.length = 0;
    },
  };
  const nextReads: (() => Promise<string[]>)[] = [];

  /** Abre la pantalla y responde lo que pide al cargar: las bodegas y los ingresos sin cerrar. */
  async function open(openReceptions: unknown[] = []) {
    TestBed.configureTestingModule({ imports: [NewEntryPage], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), { provide: GuideReader, useValue: { readVins: () => (nextReads.shift() ?? readerImpl)() } }] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(NewEntryPage);
    page = fixture.componentInstance;
    fixture.detectChanges();
    http.expectOne('/api/warehouses').flush([warehouse]);
    http.expectOne((r) => r.url === '/api/receptions' && r.params.get('status') === 'in_progress').flush(openReceptions);
    await settle();
    fixture.detectChanges();
  }

  /** Pasa al paso de datos y responde las ubicaciones y los box que pide la pantalla. */
  async function goToDetails() {
    page.goToDetails();
    http.expectOne((r) => r.url === '/api/locations').flush([location('l1', '1', 'Por ingresar'), location('l2', '2', 'Tenjo')]);
    await settle();
    http.expectOne((r) => r.url === '/api/boxes').flush([box('b1', 'l2', 'Box 1')]);
    await settle();
    fixture.detectChanges();
  }

  beforeEach(() => readVins.reset());
  /** Como `goToDetails`, pero para un vehículo cuya ubicación no se pudo preelegir (no se piden box). */
  async function goToDetailsWithoutLocation() {
    page.goToDetails();
    http.expectOne((r) => r.url === '/api/locations').flush([location('l1', '1', 'Por ingresar'), location('l2', '2', 'Tenjo')]);
    await settle();
    fixture.detectChanges();
  }

  afterEach(() => http.verify());

  it('empieza en el paso de vehículos, con la tanda vacía', async () => {
    await open();
    expect(page.step()).toBe('vehicles');
    expect(page.items()).toEqual([]);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(ENTRY_COPY.queueEmpty);
  });

  it('avisa si quedaron ingresos sin cerrar y permite retomarlos: van directo a confirmar', async () => {
    await open([openItem('1'), openItem('2')]);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(COPY.openTitle(2));
    page.resumeOpen();
    expect(page.step()).toBe('confirm');
    expect(page.savedItems().map((i) => i.receptionId)).toEqual(['1', '2']);
  });

  it('no busca si se escriben menos de 6 caracteres', async () => {
    await open();
    page.query.set('123');
    await page.search();
    expect(page.searchHint()).toBe(COPY.tooShort);
    http.expectNone('/api/arrivals');
  });

  it('agrega vehículos a la tanda sin registrarlos, y no repite uno ya agregado', async () => {
    await open();
    page.add(arrival('a1'));
    page.add(arrival('a1'));
    page.add(arrival('a2'));
    expect(page.items().map((i) => i.key)).toEqual(['a1', 'a2']);
    expect(page.items().every((i) => i.state === 'pending')).toBe(true);
    expect(page.isAdded(arrival('a1'))).toBe(true);
    http.expectNone((r) => r.url.includes('/reception'));
  });

  it('un código escaneado con un solo resultado se agrega directo y deja la búsqueda lista para el siguiente', async () => {
    await open();
    page.onScanned(' lzwadaga9pf012811 ');
    const request = http.expectOne((r) => r.url === '/api/arrivals');
    expect(request.request.params.get('search')).toBe('LZWADAGA9PF012811');
    request.flush([arrival('a1')]);
    await settle();
    expect(page.items().map((i) => i.key)).toEqual(['a1']);
    expect(page.query()).toBe('');
    expect(page.toast()).toContain('Agregado');
  });

  it('un VIN escrito con un solo resultado también se agrega directo; con varios, los lista para elegir', async () => {
    await open();
    page.query.set('PF012811');
    const one = page.search();
    http.expectOne((r) => r.url === '/api/arrivals').flush([arrival('a1')]);
    await one;
    await settle();
    expect(page.items().map((i) => i.key)).toEqual(['a1']);
    expect(page.query()).toBe('');

    page.query.set('PF0128');
    const many = page.search();
    http.expectOne((r) => r.url === '/api/arrivals').flush([arrival('a2'), arrival('a3')]);
    await many;
    await settle();
    expect(page.items().map((i) => i.key)).toEqual(['a1']); // no elige por la persona
    expect(page.results().map((r) => r.id)).toEqual(['a2', 'a3']);
  });

  it('«Ahora no» oculta el aviso de ingresos sin cerrar', async () => {
    await open([openItem('1')]);
    page.openDismissed.set(true);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain(COPY.openTitle(1));
  });

  it('ningún paso dibuja el bloque de pasos de arriba (solo la etiqueta «Paso n de 3»); el paso 1 trae el pie con el estado y los botones', async () => {
    await open();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('ol[aria-label="Pasos del ingreso"]')).toBeNull();
    expect(root.textContent).toContain(ENTRY_COPY.needOneVehicle);
    page.add(arrival('a1'));
    fixture.detectChanges();
    expect(root.textContent).toContain(ENTRY_COPY.vehiclesReady(1));
  });

  it('quitar un vehículo pendiente lo saca de la tanda', async () => {
    await open();
    page.add(arrival('a1'));
    page.add(arrival('a2'));
    page.removeItem('a1');
    expect(page.items().map((i) => i.key)).toEqual(['a2']);
  });

  it('al pasar a los datos muestra solo las ubicaciones de la bodega del VIN y deja elegida la del DMS', async () => {
    await open();
    page.add(arrival('a1'));
    await goToDetails();
    expect(page.step()).toBe('details');
    expect(page.locations().map((l) => l.name)).toEqual(['Por ingresar', 'Tenjo']);
    expect(page.draft()?.locationId).toBe('l2');
    expect(page.boxes().map((b) => b.name)).toEqual(['Box 1']);
    expect(page.draft()?.mileage).toBe('12');
    expect(page.canSave()).toBe(true);
  });

  it('si Gestyx no tiene la bodega, lo explica y no deja guardar', async () => {
    await open();
    page.add(arrival('a1', { warehouseDmsId: '9999' }));
    page.goToDetails();
    await settle();
    expect(page.warehouseMissing()).toBe(true);
    expect(page.canSave()).toBe(false);
    http.expectNone('/api/locations');
  });

  it('un VIN en revisión se puede guardar, con su aviso', async () => {
    await open();
    page.add(arrival('a1', { vin: 'LZWADAGA9PF0128130', status: 'needs_review', reviewReason: 'invalid_vin_length' }));
    await goToDetails();
    expect(page.reviewLength()).toBe(18);
    expect(page.canSave()).toBe(true);
  });

  it('no avisa de longitud si el servidor no dejó el VIN en revisión', async () => {
    await open();
    page.add(arrival('a1', { vin: 'LZWADAGA9PF0128130', status: 'pending' }));
    await goToDetails();
    expect(page.reviewLength()).toBeNull();
  });

  it('no deja guardar con un kilometraje que no es número', async () => {
    await open();
    page.add(arrival('a1'));
    await goToDetails();
    page.patchDraft({ mileage: '12a' });
    expect(page.mileageInvalid()).toBe(true);
    expect(page.canSave()).toBe(false);
  });

  it('guarda con lo elegido, incluido el checklist, y pasa al siguiente pendiente', async () => {
    await open();
    page.add(arrival('a1'));
    page.add(arrival('a2'));
    await goToDetails();
    page.patchDraft({ boxId: 'b1', mileage: '15', notes: '  rayón leve ' });
    page.toggleCheck('jack');
    page.patchChecklist({ keyCopies: '2', otherAccessories: ' tapetes ' });

    const saving = page.save();
    const post = http.expectOne('/api/arrivals/a1/reception');
    expect(post.request.body).toEqual({
      locationId: 'l2',
      boxId: 'b1',
      mileage: 15,
      notes: 'rayón leve',
      checklist: expect.objectContaining({ version: 1, keyCopies: 2, otherAccessories: 'tapetes' }),
    });
    // lo marcado llegó; lo que no se marcó se manda como «no llegó»
    expect(post.request.body.checklist.items.jack).toBe(true);
    expect(post.request.body.checklist.items.spareTire).toBe(false);
    post.flush(reception('r1', 'a1'));
    await saving;

    expect(page.items()[0]).toMatchObject({ state: 'saved', receptionId: 'r1', place: 'Tenjo · Box 1' });
    expect(page.currentKey()).toBe('a2');
    expect(page.step()).toBe('details');
    // el siguiente empieza con el checklist en blanco
    expect(page.answered()).toBe(0);
    await settle();
    expect(page.isLastPending()).toBe(true);
  });

  it('sin tocar el checklist no manda ninguno (es opcional)', async () => {
    await open();
    page.add(arrival('a1'));
    await goToDetails();
    const saving = page.save();
    const post = http.expectOne('/api/arrivals/a1/reception');
    expect(post.request.body.checklist).toBeNull();
    post.flush(reception('r1', 'a1'));
    await saving;
  });

  it('el checklist: marcar y desmarcar, «Todo llegó» y «Limpiar»; el contador cuenta lo que llegó', async () => {
    await open();
    page.add(arrival('a1'));
    await goToDetails();
    page.toggleCheck('jack');
    page.toggleCheck('wipers');
    page.patchChecklist({ keyCopies: '1' });
    expect(page.answered()).toBe(3);
    page.toggleCheck('jack');
    expect(page.draft()?.checklist.items).toEqual({ wipers: true });
    expect(page.answered()).toBe(2);

    page.markAllArrived();
    expect(page.answered()).toBe(12); // 11 de la lista + llaves (1 copia)
    page.patchChecklist({ otherAccessories: 'cubre asientos' });
    page.clearChecklist();
    expect(page.answered()).toBe(0);
    expect(page.draft()?.checklist.keyCopies).toBe('');
    expect(page.draft()?.checklist.otherAccessories).toBe('cubre asientos'); // el texto libre no se borra
  });

  it('el checklist se dibuja como botones marcables y los marca al pulsarlos', async () => {
    await open();
    page.add(arrival('a1'));
    await goToDetails();
    const root = fixture.nativeElement as HTMLElement;
    const chip = () => Array.from(root.querySelectorAll<HTMLElement>('[role=checkbox]')).find((b) => b.textContent?.trim() === 'Gata');
    expect(chip()?.getAttribute('aria-checked')).toBe('false');
    chip()?.click();
    fixture.detectChanges();
    expect(chip()?.getAttribute('aria-checked')).toBe('true');
    expect(root.textContent).toContain(ENTRY_COPY.checklistSummary(1, 12));
  });

  it('la pestaña de fotos: elegir, contar, cambiar y quitar; son de cada vehículo y no se mandan al guardar', async () => {
    await open();
    page.add(arrival('a1'));
    page.add(arrival('a2'));
    await goToDetails();
    const photo = (name: string) => new File(['x'], name, { type: 'image/jpeg' });
    page.setPhoto('front', photo('f.jpg'));
    page.setPhoto('left', photo('l.jpg'));
    expect(page.photoCount()).toBe(2);
    expect(Object.keys(page.draft()?.photos ?? {})).toEqual(['front', 'left']);
    page.setPhoto('front', photo('f2.jpg'));
    expect(page.draft()?.photos.front?.name).toBe('f2.jpg');
    expect(page.photoCount()).toBe(2);
    page.removePhoto('left');
    expect(page.photoCount()).toBe(1);
    page.setPhoto('rear', undefined);
    expect(page.photoCount()).toBe(1);

    page.tab.set('photos');
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain(ENTRY_COPY.photosNotSaved);
    expect(text).toContain('Lateral derecho');
    expect(text).toContain('(1/4)');

    const saving = page.save();
    const post = http.expectOne('/api/arrivals/a1/reception');
    expect(Object.keys(post.request.body)).not.toContain('photos');
    post.flush(reception('r1', 'a1'));
    await saving;
    // el siguiente vehículo empieza sin fotos
    expect(page.photoCount()).toBe(0);
  });

  it('«Subir varias a la vez» reparte en las vistas vacías y las que sobran son de detalle; «Limpiar» quita todo', async () => {
    await open();
    page.add(arrival('a1'));
    await goToDetails();
    const photo = (name: string) => new File(['x'], name, { type: 'image/jpeg' });
    page.setPhoto('rear', photo('r.jpg'));
    page.addPhotos([photo('1.jpg'), photo('2.jpg'), photo('3.jpg'), photo('4.jpg'), new File(['x'], 'doc.pdf', { type: 'application/pdf' })]);
    const draft = page.draft();
    expect(Object.keys(draft?.photos ?? {}).sort()).toEqual(['front', 'left', 'rear', 'right']);
    expect(draft?.photos.rear?.name).toBe('r.jpg'); // la que ya estaba no se pisa
    expect(draft?.photos.front?.name).toBe('1.jpg');
    expect(draft?.detailPhotos.map((d) => d.name)).toEqual(['4.jpg']); // el PDF se ignora
    expect(page.photoCount()).toBe(4);

    page.addDetailPhoto(photo('d.jpg'));
    expect(page.draft()?.detailPhotos).toHaveLength(2);
    page.removeDetailPhoto(0);
    expect(page.draft()?.detailPhotos.map((d) => d.name)).toEqual(['d.jpg']);
    page.clearPhotos();
    expect(page.photoCount()).toBe(0);
    expect(page.draft()?.detailPhotos).toEqual([]);
  });

  it('el pie de PC dice a dónde vuelve «←» y cómo va el vehículo, y cambia con la pestaña', async () => {
    await open();
    page.add(arrival('a1'));
    page.add(arrival('a2'));
    await goToDetails();
    expect(page.backLabel()).toBe(ENTRY_COPY.backVehicles);
    expect(page.footerStatus()).toBe(ENTRY_COPY.footerChecklist(1, 2, 0, 12));
    page.goToTab('photos');
    expect(page.backLabel()).toBe('Checklist');
    expect(page.footerStatus()).toBe(ENTRY_COPY.footerPhotos(1, 2, 0, 4));
    page.goBack();
    expect(page.tab()).toBe('checklist');
    page.goBack();
    expect(page.step()).toBe('vehicles');
  });

  describe('el recorrido de las pestañas con «Siguiente»', () => {
    it('el botón principal avanza por las pestañas y solo en la última guarda', async () => {
      await open();
      page.add(arrival('a1'));
      page.add(arrival('a2'));
      await goToDetails();
      expect(page.tab()).toBe('checklist');
      expect(page.primaryLabel()).toBe(ENTRY_COPY.nextTab('Fotos'));
      expect(page.primaryDisabled()).toBe(false);

      page.primaryAction();
      expect(page.tab()).toBe('photos');
      expect(page.primaryLabel()).toBe(ENTRY_COPY.nextTab('Observaciones'));
      page.primaryAction();
      expect(page.tab()).toBe('notes');
      expect(page.primaryLabel()).toBe(ENTRY_COPY.saveNext(1, 2));
      http.expectNone('/api/arrivals/a1/reception'); // recorrer las pestañas no guarda nada

      const saving = page.primaryAction();
      void saving;
      const post = http.expectOne('/api/arrivals/a1/reception');
      post.flush(reception('r1', 'a1'));
      await settle();
      // el siguiente vehículo empieza otra vez en el checklist
      expect(page.currentKey()).toBe('a2');
      expect(page.tab()).toBe('checklist');
    });

    it('«Anterior» retrocede y no pasa de la primera pestaña', async () => {
      await open();
      page.add(arrival('a1'));
      await goToDetails();
      page.previousTab();
      expect(page.tab()).toBe('checklist');
      page.goToTab('notes');
      page.previousTab();
      expect(page.tab()).toBe('photos');
    });

    it('en la última pestaña el botón principal se desactiva si no se puede guardar, pero antes no', async () => {
      await open();
      page.add(arrival('a1', { locationDmsCode: '77' }));
      await goToDetailsWithoutLocation();
      expect(page.primaryDisabled()).toBe(false); // puede recorrer las pestañas
      page.goToTab('notes');
      expect(page.primaryDisabled()).toBe(true);
    });

    it('el pie de la pantalla trae Guardar y el botón de la pestaña siguiente; en la última, solo guardar', async () => {
      await open();
      page.add(arrival('a1'));
      await goToDetails();
      const footer = () => Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('.sticky.lg\\:flex')).map((e) => e.textContent ?? '').join(' ');
      expect(footer()).toContain(ENTRY_COPY.saveOnly);
      expect(footer()).toContain(ENTRY_COPY.nextTab('Fotos'));
      page.goToTab('notes');
      fixture.detectChanges();
      expect(footer()).not.toContain(ENTRY_COPY.saveOnly + 'Guardar'); // un solo botón de guardar
      expect(footer().match(/Guardar/g)).toHaveLength(1);
      expect(footer()).toContain(ENTRY_COPY.saveFinish);
    });
  });

  describe('cuando un vehículo no se puede guardar', () => {
    it('explica por qué: falta elegir la ubicación', async () => {
      await open();
      page.add(arrival('a1', { locationDmsCode: '77' })); // el DMS dijo una ubicación que no existe: no queda ninguna elegida
      await goToDetailsWithoutLocation();
      expect(page.draft()?.locationId).toBe('');
      expect(page.canSave()).toBe(false);
      expect(page.saveHint()).toBe(ENTRY_COPY.hintPickLocation);
      fixture.detectChanges();
      expect((fixture.nativeElement as HTMLElement).textContent).toContain(ENTRY_COPY.hintPickLocation);
      const choosing = page.setLocation('l2');
      http.expectOne((r) => r.url === '/api/boxes').flush([box('b1', 'l2', 'Box 1')]);
      await choosing;
      expect(page.saveHint()).toBeNull();
    });

    it('explica por qué: la bodega no tiene ubicaciones', async () => {
      await open();
      page.add(arrival('a1'));
      page.goToDetails();
      http.expectOne((r) => r.url === '/api/locations').flush([]);
      await settle();
      expect(page.saveHint()).toBe(ENTRY_COPY.hintNoLocations);
    });

    it('sin ubicaciones en la bodega, el aviso trae ahí mismo la salida: quitar el vehículo', async () => {
      await open();
      page.add(arrival('a1'));
      page.goToDetails();
      http.expectOne((r) => r.url === '/api/locations').flush([]);
      await settle();
      fixture.detectChanges();
      const remove = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).find((b) => b.textContent?.includes(ENTRY_COPY.removeThisVehicle));
      expect(remove).toBeTruthy();
      remove?.click();
      fixture.detectChanges();
      // era el único: la tanda queda vacía y se vuelve al primer paso, no a un «confirmar» vacío
      expect(page.items()).toEqual([]);
      expect(page.step()).toBe('vehicles');
    });

    it('con uno ya guardado, se puede ir a confirmar sin él, y se avisa que quedó fuera', async () => {
      await open();
      page.add(arrival('a1'));
      page.add(arrival('a2', { locationDmsCode: '77' }));
      await goToDetails();
      const saving = page.save();
      http.expectOne('/api/arrivals/a1/reception').flush(reception('r1', 'a1'));
      await saving;
      await settle();
      expect(page.currentKey()).toBe('a2');
      expect(page.canSave()).toBe(false);
      fixture.detectChanges();
      expect((fixture.nativeElement as HTMLElement).textContent).toContain(ENTRY_COPY.hintSkipToConfirm);

      page.goToConfirm();
      fixture.detectChanges();
      expect(page.step()).toBe('confirm');
      expect(page.savedItems().map((i) => i.key)).toEqual(['a1']);
      expect((fixture.nativeElement as HTMLElement).textContent).toContain(ENTRY_COPY.pendingLeft(1));
      // y se puede cerrar solo con el guardado
      const closing = page.closeRegistration();
      const complete = http.expectOne('/api/receptions/complete');
      expect(complete.request.body).toEqual({ receptionIds: ['r1'] });
      complete.flush({ deliveryNoteId: null, receptionIds: ['r1'] });
      await closing;
      expect(page.step()).toBe('done');
    });

    it('sin nada guardado no hay salida a confirmar', async () => {
      await open();
      page.add(arrival('a1', { locationDmsCode: '77' }));
      await goToDetailsWithoutLocation();
      expect(page.savedItems()).toHaveLength(0);
      fixture.detectChanges();
      expect((fixture.nativeElement as HTMLElement).textContent).not.toContain(ENTRY_COPY.hintSkipToConfirm);
    });
  });

  it('copias de llaves inválidas bloquean guardar', async () => {
    await open();
    page.add(arrival('a1'));
    await goToDetails();
    page.patchChecklist({ keyCopies: '99' });
    expect(page.keyCopiesInvalid()).toBe(true);
    expect(page.canSave()).toBe(false);
  });

  it('al guardar el último pasa a confirmar', async () => {
    await open();
    page.add(arrival('a1'));
    await goToDetails();
    const saving = page.save();
    http.expectOne('/api/arrivals/a1/reception').flush(reception('r1', 'a1'));
    await saving;
    expect(page.step()).toBe('confirm');
    expect(page.currentKey()).toBeNull();
    expect(page.savedItems()).toHaveLength(1);
    expect(page.guideNumber()).toBe('');
  });

  it('si otra persona ya registró el vehículo (409), lo dice y no avanza', async () => {
    await open();
    page.add(arrival('a1'));
    await goToDetails();
    const saving = page.save();
    http.expectOne('/api/arrivals/a1/reception').flush({ message: 'x' }, { status: 409, statusText: 'Conflict' });
    await saving;
    expect(page.detailsError()).toBe(COPY.errors.taken);
    expect(page.step()).toBe('details');
    expect(page.items()[0].state).toBe('pending');
  });

  it('muestra el mensaje de la API cuando rechaza la recepción', async () => {
    await open();
    page.add(arrival('a1'));
    await goToDetails();
    const saving = page.save();
    http.expectOne('/api/arrivals/a1/reception').flush({ message: 'La ubicación no es de la bodega del vehículo.' }, { status: 400, statusText: 'Bad Request' });
    await saving;
    expect(page.detailsError()).toBe('La ubicación no es de la bodega del vehículo.');
  });

  it('desde la tira se puede cambiar de vehículo pendiente, pero no abrir uno ya guardado', async () => {
    await open();
    page.add(arrival('a1'));
    page.add(arrival('a2'));
    await goToDetails();
    const switching = page.select('a2');
    await settle();
    await switching;
    expect(page.currentKey()).toBe('a2');
    await page.select('a1');
    await settle();
    const saving = page.save();
    http.expectOne('/api/arrivals/a1/reception').flush(reception('r1', 'a1'));
    await saving;
    const before = page.currentKey();
    await page.select('a1'); // ya guardado: no hace nada
    expect(page.currentKey()).toBe(before);
  });

  it('cerrar con número de guía la manda normalizada para vincularla a toda la tanda', async () => {
    await open([openItem('1'), openItem('2')]);
    page.resumeOpen();
    page.guideNumber.set(' t001 - 004582 ');
    page.normalizeGuideNumber();
    expect(page.guideNumber()).toBe('T001-004582');
    const closing = page.closeRegistration();
    const complete = http.expectOne('/api/receptions/complete');
    expect(complete.request.body).toEqual({ receptionIds: ['1', '2'], deliveryNoteNumber: 'T001-004582' });
    complete.flush({ deliveryNoteId: 'n1', receptionIds: ['1', '2'] });
    await closing;
    expect(page.step()).toBe('done');
  });

  it('cerrar sin guía completa las recepciones sin mandar número', async () => {
    await open([openItem('1'), openItem('2')]);
    page.resumeOpen();
    const closing = page.closeRegistration();
    const complete = http.expectOne('/api/receptions/complete');
    expect(complete.request.body).toEqual({ receptionIds: ['1', '2'] });
    complete.flush({ deliveryNoteId: null, receptionIds: ['1', '2'] });
    await closing;
    expect(page.step()).toBe('done');
    expect(page.closedCount()).toBe(2);
  });

  it('si falla el cierre, lo avisa y se puede reintentar', async () => {
    await open([openItem('1')]);
    page.resumeOpen();
    const closing = page.closeRegistration();
    http.expectOne('/api/receptions/complete').flush({ message: 'Alguna recepción ya estaba cerrada.' }, { status: 409, statusText: 'Conflict' });
    await closing;
    expect(page.closeError()).toBe('Alguna recepción ya estaba cerrada.');
    expect(page.step()).toBe('confirm');
    expect(page.closing()).toBe(false);
  });

  describe('la guía y sus VIN', () => {
    const photo = () => new File(['x'], 'guia.png', { type: 'image/png' });
    const pdf = () => new File(['x'], 'guia.pdf', { type: 'application/pdf' });

    /** Una tanda de 2 vehículos ya guardados, lista en el paso de confirmar. */
    async function twoSaved() {
      await open([openItem('1'), openItem('2')]);
      page.resumeOpen();
      return page.savedItems().map((item) => item.vin);
    }

    it('al subir la foto lee sus VIN y los compara con la tanda', async () => {
      const [a, b] = await twoSaved();
      readVins.mockResolvedValue([a, b]);
      await page.onGuideFile(photo());
      expect(page.guideVins()).toEqual([a, b]);
      expect(page.comparison().ok).toBe(true);
      expect(page.canClose()).toBe(true);
      expect(page.inGuide(a)).toBe(true);
    });

    it('si la guía trae 3 VIN y la tanda 2, no deja cerrar y no llama al servidor', async () => {
      const [a, b] = await twoSaved();
      readVins.mockResolvedValue([a, b, 'LZWADAGA9VB053215']);
      await page.onGuideFile(photo());
      expect(page.comparison().extra).toEqual(['LZWADAGA9VB053215']);
      expect(page.canClose()).toBe(false);
      await page.closeRegistration();
      http.expectNone('/api/receptions/complete');
      expect(page.step()).toBe('confirm');
    });

    it('si la guía trae menos VIN que la tanda, tampoco deja cerrar; al agregar el que falta sí', async () => {
      const [a, b] = await twoSaved();
      readVins.mockResolvedValue([a]);
      await page.onGuideFile(photo());
      expect(page.comparison().missing).toEqual([b]);
      expect(page.canClose()).toBe(false);
      page.guideVinInput.set(b.toLowerCase());
      page.addGuideVin();
      expect(page.canClose()).toBe(true);
    });

    it('quitar el VIN que sobra (un error de lectura) permite cerrar, y se manda al servidor para que lo vuelva a comprobar', async () => {
      const [a, b] = await twoSaved();
      readVins.mockResolvedValue([a, b, 'LZWADAGA9VB053215']);
      await page.onGuideFile(photo());
      page.removeGuideVin('LZWADAGA9VB053215');
      expect(page.canClose()).toBe(true);
      page.guideNumber.set('T001-1');
      const closing = page.closeRegistration();
      const complete = http.expectOne('/api/receptions/complete');
      expect(complete.request.body).toEqual({ receptionIds: ['1', '2'], deliveryNoteNumber: 'T001-1', guideVins: [a, b] });
      complete.flush({ deliveryNoteId: null, receptionIds: ['1', '2'] });
      await closing;
      expect(page.step()).toBe('done');
    });

    it('un VIN mal leído se corrige con la sugerencia (se parece a uno de la tanda que falta)', async () => {
      const [a, b] = await twoSaved();
      const misread = b.slice(0, -1) + 'Z';
      readVins.mockResolvedValue([a, misread]);
      await page.onGuideFile(photo());
      expect(page.suggestions()).toEqual([{ read: misread, expected: b }]);
      page.useSuggestion(page.suggestions()[0]);
      expect(page.comparison().ok).toBe(true);
    });

    it('un VIN agregado a mano debe tener entre 16 y 18 caracteres', async () => {
      await twoSaved();
      readVins.mockResolvedValue([]);
      await page.onGuideFile(photo());
      page.guideVinInput.set('ABC123');
      page.addGuideVin();
      expect(page.guideVinHint()).toBe(ENTRY_COPY.guideVinInvalid);
      expect(page.guideVins()).toEqual([]);
    });

    it('no bloquea el cierre mientras lee, ni deja cerrar a medias', async () => {
      await twoSaved();
      let finish: (vins: string[]) => void = () => undefined;
      readVins.mockReturnValue(new Promise<string[]>((resolve) => (finish = resolve)));
      const reading = page.onGuideFile(photo());
      expect(page.guideReading()).toBe(true);
      expect(page.canClose()).toBe(false);
      finish([]);
      await reading;
      expect(page.guideReading()).toBe(false);
      expect(page.guideReadNote()).toBe(ENTRY_COPY.guideNoVinsRead);
    });

    it('un PDF no se lee solo: avisa y la lista se arma a mano', async () => {
      const [a, b] = await twoSaved();
      readVins.mockImplementation(async () => {
        throw new GuideReadError('pdf_unsupported');
      });
      await page.onGuideFile(pdf());
      expect(page.guideReadNote()).toBe(ENTRY_COPY.guidePdfNote);
      expect(page.canClose()).toBe(false);
      page.guideVinInput.set(a);
      page.addGuideVin();
      page.guideVinInput.set(b);
      page.addGuideVin();
      expect(page.canClose()).toBe(true);
    });

    it('si falla la lectura avisa, y se puede quitar el archivo para cerrar sin guía', async () => {
      await twoSaved();
      readVins.mockImplementation(async () => {
        throw new GuideReadError('read_failed');
      });
      await page.onGuideFile(photo());
      expect(page.guideReadNote()).toBe(ENTRY_COPY.guideReadFailed);
      expect(page.canClose()).toBe(false);
      page.removeGuideFile();
      expect(page.canClose()).toBe(true);
      expect(page.guideVins()).toEqual([]);
    });

    it('una lectura vieja no pisa la de un archivo elegido después', async () => {
      const [a, b] = await twoSaved();
      let finishOld: (vins: string[]) => void = () => undefined;
      readVins.mockReturnValueOnce(new Promise<string[]>((resolve) => (finishOld = resolve)));
      const first = page.onGuideFile(photo());
      readVins.mockResolvedValueOnce([a, b]);
      await page.onGuideFile(photo());
      finishOld(['LZWADAGA9VB053215']);
      await first;
      expect(page.guideVins()).toEqual([a, b]);
    });

    it('si el servidor rechaza por los VIN (422), lo muestra y no cierra', async () => {
      const [a, b] = await twoSaved();
      readVins.mockResolvedValue([a, b]);
      await page.onGuideFile(photo());
      page.guideNumber.set('T001-1');
      const closing = page.closeRegistration();
      http.expectOne('/api/receptions/complete').flush({ message: 'Los VIN de la guía no coinciden con los de la tanda' }, { status: 422, statusText: 'Unprocessable' });
      await closing;
      expect(page.closeError()).toContain('no coinciden');
      expect(page.step()).toBe('confirm');
    });

    it('un ingreso nuevo limpia la guía y sus VIN', async () => {
      const [a] = await twoSaved();
      readVins.mockResolvedValue([a]);
      await page.onGuideFile(photo());
      page.newEntry();
      http.expectOne('/api/warehouses').flush([warehouse]);
      http.expectOne((r) => r.url === '/api/receptions').flush([]);
      await settle();
      expect(page.guideFile()).toBeNull();
      expect(page.guideVins()).toEqual([]);
    });
  });

  it('«Agregar otro vehículo» desde confirmar vuelve al primer paso sin perder lo guardado', async () => {
    await open([openItem('1')]);
    page.resumeOpen();
    page.step.set('vehicles');
    expect(page.savedItems()).toHaveLength(1);
  });

  it('un ingreso nuevo vuelve al inicio y limpia la tanda', async () => {
    await open([openItem('1')]);
    page.resumeOpen();
    page.newEntry();
    http.expectOne('/api/warehouses').flush([warehouse]);
    http.expectOne((r) => r.url === '/api/receptions').flush([]);
    await settle();
    expect(page.items()).toEqual([]);
    expect(page.step()).toBe('vehicles');
  });

  it('cancelar vuelve a la lista de ingresos', async () => {
    await open();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    page.cancel();
    expect(navigate).toHaveBeenCalledWith(['/inventario/ingreso']);
  });

  it('el paso 2 dibuja la tira de la tanda y las dos columnas', async () => {
    await open();
    page.add(arrival('a1'));
    page.add(arrival('a2'));
    await goToDetails();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain(ENTRY_COPY.stripCurrent);
    expect(text).toContain(ENTRY_COPY.stripPending);
    expect(text).toContain(ENTRY_COPY.placeCard);
    expect(text).toContain(ENTRY_COPY.nextTab('Fotos'));
    expect(text).toContain(ENTRY_COPY.saveOnly);
    expect(text).toContain(ENTRY_COPY.tabChecklist);
    expect(text).toContain('Gata');
    expect(text).not.toContain(ENTRY_COPY.guideCardTitle);
  });
});
