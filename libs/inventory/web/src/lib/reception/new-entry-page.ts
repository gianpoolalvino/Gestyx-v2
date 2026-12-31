import { HttpErrorResponse } from '@angular/common/http';
import { NgTemplateOutlet } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { firstValueFrom } from 'rxjs';
import { CHECKLIST_GROUPS, VEHICLE_PHOTO_SLOTS, canonicalVin, compareVins } from '@gestyx/contracts-inventory';
import type { Arrival, Box, ChecklistItemKey, Location, ReceptionListItem, VehiclePhotoKey, Warehouse } from '@gestyx/contracts-inventory';
import { InventoryApi } from '../warehouses/inventory-api';
import {
  ChecklistDraft,
  Draft,
  EntryItem,
  GuideFile,
  allArrivedItems,
  arrivedCount,
  checklistTotal,
  emptyChecklist,
  isKeyCopiesInvalid,
  isMileageInvalid,
  label,
  newDraft,
  nextPendingKey,
  pendingCount,
  positionOf,
  toChecklistPayload,
} from './entry-flow';
import { GuideReadError, GuideReader } from './guide-reader';
import { PhotoPreparer, fileSizeAlert } from '@gestyx/web-files';
import { VinSuggestion, suggestFixes } from './guide-check';
import { COPY, ENTRY_COPY, receptionErrorMessage } from './reception-copy';
import { canSearchVin, cleanCode, cleanVinText, splitVin } from './vin-input';
import { VinScanner } from './vin-scanner';

type Step = 'vehicles' | 'details' | 'confirm' | 'done';
type Tab = 'checklist' | 'photos' | 'notes';

/** El orden de las pestañas del paso 2: se recorren con «Siguiente». */
const TABS: readonly Tab[] = ['checklist', 'photos', 'notes'];

const STEP_NUMBER: Record<Step, number> = { vehicles: 1, details: 2, confirm: 3, done: 3 };

/**
 * Nuevo ingreso vehicular, en pantalla completa y por pasos: 1) armar la tanda (escanear o escribir los VIN),
 * 2) completar los datos de cada vehículo (ubicación, box, kilometraje, checklist y observaciones) y guardarlo, 3) revisar,
 * adjuntar la guía de remisión de la tanda (opcional) y cerrar el registro. Cada vehículo se guarda al terminar su paso, pero no aparece en el inventario hasta cerrar.
 */
@Component({
  selector: 'gx-new-entry-page',
  imports: [ButtonModule, MessageModule, NgTemplateOutlet, VinScanner],
  templateUrl: './new-entry-page.html',
})
export class NewEntryPage implements OnInit, OnDestroy {
  private readonly api = inject(InventoryApi);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly router = inject(Router);
  private readonly guideReader = inject(GuideReader);
  private readonly photoPreparer = inject(PhotoPreparer);
  protected readonly copy = COPY;
  protected readonly entry = ENTRY_COPY;
  protected readonly splitVin = splitVin;
  protected readonly checklistGroups = CHECKLIST_GROUPS;
  protected readonly checklistTotal = checklistTotal;
  protected readonly photoSlots = VEHICLE_PHOTO_SLOTS;
  protected readonly Math = Math;

  readonly step = signal<Step>('vehicles');
  readonly tab = signal<Tab>('checklist');
  readonly loadError = signal<string | null>(null);
  readonly warehouses = signal<Warehouse[]>([]);
  /** Ingresos que quedaron guardados pero sin cerrar (de otra sesión o de una pantalla cerrada a medias). */
  readonly openReceptions = signal<ReceptionListItem[]>([]);
  /** «Ahora no» en el aviso de ingresos sin cerrar: se oculta mientras dure esta pantalla. */
  readonly openDismissed = signal(false);

  // --- 1) Vehículos ---
  readonly query = signal('');
  readonly results = signal<Arrival[]>([]);
  readonly searched = signal(false);
  readonly searching = signal(false);
  readonly searchHint = signal<string | null>(null);
  readonly scanning = signal(false);
  readonly toast = signal<string | null>(null);
  readonly items = signal<EntryItem[]>([]);

  // --- 2) Datos del vehículo en curso ---
  readonly currentKey = signal<string | null>(null);
  private readonly locationsByWarehouse = signal<Record<string, Location[]>>({});
  private readonly boxesByLocation = signal<Record<string, Box[]>>({});
  readonly saving = signal(false);
  readonly detailsError = signal<string | null>(null);
  /** El vehículo quedó guardado, pero alguna foto no se pudo subir. */
  readonly photoWarning = signal<string | null>(null);
  /** Alerta de un archivo que pasa el peso máximo. */
  readonly fileAlert = signal<string | null>(null);

  // --- 3) Cierre ---
  readonly closing = signal(false);
  readonly closeError = signal<string | null>(null);
  readonly closedCount = signal(0);
  /** La guía de remisión de la tanda (opcional): una sola para todos los vehículos guardados. */
  readonly guideNumber = signal('');
  readonly guideFile = signal<GuideFile | null>(null);
  /** Los VIN que trae la guía: los lee el OCR y la persona los corrige. Se comparan con la tanda. */
  readonly guideVins = signal<string[]>([]);
  readonly guideReading = signal(false);
  readonly guideProgress = signal(0);
  /** Aviso sobre la lectura (no se pudo leer, no se leen PDF…): la lista se completa a mano. */
  readonly guideReadNote = signal<string | null>(null);
  readonly guideVinInput = signal('');
  readonly guideVinHint = signal<string | null>(null);
  /** Para ignorar el resultado de una lectura vieja si se eligió otro archivo mientras tanto. */
  private guideReadToken = 0;

  /** Las direcciones temporales de archivos de guía que creó esta pantalla, para liberarlas al salir. */
  private readonly createdUrls: string[] = [];

  readonly current = computed(() => this.items().find((item) => item.key === this.currentKey()) ?? null);
  readonly draft = computed(() => this.current()?.draft ?? null);
  readonly stepNumber = computed(() => STEP_NUMBER[this.step()]);
  readonly pendingCount = computed(() => pendingCount(this.items()));
  readonly savedItems = computed(() => this.items().filter((item) => item.state === 'saved'));
  readonly position = computed(() => positionOf(this.items(), this.currentKey()));
  readonly isLastPending = computed(() => this.pendingCount() <= 1);

  private readonly currentWarehouse = computed(() => {
    const arrival = this.current()?.arrival;
    return arrival ? this.warehouses().find((w) => w.dmsId === arrival.warehouseDmsId) ?? null : null;
  });
  readonly warehouseMissing = computed(() => !!this.current()?.arrival && !this.currentWarehouse());
  readonly warehouseCode = computed(() => this.current()?.arrival?.warehouseDmsId ?? '');
  readonly warehouseName = computed(() => this.currentWarehouse()?.name ?? this.warehouseCode());
  readonly locations = computed(() => {
    const warehouse = this.currentWarehouse();
    return warehouse ? this.locationsByWarehouse()[warehouse.id] ?? [] : [];
  });
  readonly boxes = computed(() => this.boxesByLocation()[this.draft()?.locationId ?? ''] ?? []);

  /** El largo del VIN, solo si el servidor lo dejó «en revisión» por no medir 17 (la regla es del servidor). */
  readonly reviewLength = computed(() => {
    const arrival = this.current()?.arrival;
    return arrival?.status === 'needs_review' && arrival.reviewReason === 'invalid_vin_length' ? arrival.vin.length : null;
  });
  readonly mileageInvalid = computed(() => isMileageInvalid(this.draft()?.mileage ?? ''));
  readonly keyCopiesInvalid = computed(() => isKeyCopiesInvalid(this.draft()?.checklist.keyCopies ?? ''));
  readonly answered = computed(() => {
    const draft = this.draft();
    return draft ? arrivedCount(draft.checklist) : 0;
  });
  /** Por qué no se puede guardar el vehículo en curso, dicho con palabras (el botón desactivado solo no explica nada). */
  readonly saveHint = computed<string | null>(() => {
    const draft = this.draft();
    if (!draft || this.current()?.state !== 'pending' || this.saving() || this.warehouseMissing()) {
      return null;
    }
    if (!draft.locationId) {
      return this.locations().length === 0 ? ENTRY_COPY.hintNoLocations : ENTRY_COPY.hintPickLocation;
    }
    if (this.mileageInvalid()) {
      return COPY.mileageHelp;
    }
    return this.keyCopiesInvalid() ? ENTRY_COPY.keysCopiesInvalid : null;
  });
  readonly tabIndex = computed(() => TABS.indexOf(this.tab()));
  readonly isLastTab = computed(() => this.tabIndex() === TABS.length - 1);
  /** El botón principal del paso 2: «Siguiente: …» mientras queden pestañas, y al final guarda el vehículo. */
  readonly primaryLabel = computed(() => {
    if (!this.isLastTab()) {
      return ENTRY_COPY.nextTab(ENTRY_COPY.tabShort[TABS[this.tabIndex() + 1]]);
    }
    return this.saving() ? ENTRY_COPY.saving : this.isLastPending() ? ENTRY_COPY.saveFinish : ENTRY_COPY.saveNext(this.position().position, this.position().total);
  });
  /** A dónde lleva «←» en el pie: a la pestaña anterior o, en la primera, a la lista de vehículos. */
  readonly backLabel = computed(() => (this.tabIndex() === 0 ? ENTRY_COPY.backVehicles : ENTRY_COPY.tabShort[TABS[this.tabIndex() - 1]]));
  /** El estado del pie: qué vehículo es y cómo va la pestaña. */
  readonly footerStatus = computed(() => {
    const { position, total } = this.position();
    switch (this.tab()) {
      case 'checklist':
        return ENTRY_COPY.footerChecklist(position, total, this.answered(), this.checklistTotal);
      case 'photos':
        return ENTRY_COPY.footerPhotos(position, total, this.photoCount(), this.photoSlots.length);
      default:
        return ENTRY_COPY.footerNotes(position, total);
    }
  });
  readonly primaryDisabled = computed(() => this.isLastTab() && !this.canSave());
  readonly canSave = computed(() => {
    const draft = this.draft();
    return !!draft && this.current()?.state === 'pending' && !!draft.locationId && !this.warehouseMissing() && !this.mileageInvalid() && !this.keyCopiesInvalid() && !this.saving();
  });
  /** Los VIN de la tanda (los guardados) contra los de la guía; solo cuenta si se adjuntó el archivo de la guía. */
  readonly batchVins = computed(() => this.savedItems().map((item) => item.vin));
  readonly comparison = computed(() => compareVins(this.batchVins(), this.guideVins()));
  readonly suggestions = computed<VinSuggestion[]>(() => suggestFixes(this.comparison().extra, this.comparison().missing));
  readonly guideBlocked = computed(() => !!this.guideFile() && (this.guideReading() || !this.comparison().ok));
  readonly canClose = computed(() => this.savedItems().length > 0 && !this.closing() && !this.guideBlocked());
  readonly guideSafeUrl = computed<SafeResourceUrl | null>(() => {
    const file = this.guideFile();
    // La dirección la crea el propio navegador a partir del archivo elegido: es seguro mostrarla.
    return file ? this.sanitizer.bypassSecurityTrustResourceUrl(file.url) : null;
  });

  ngOnInit(): void {
    void this.loadStart();
  }

  ngOnDestroy(): void {
    this.createdUrls.forEach((url) => URL.revokeObjectURL(url));
  }

  private async loadStart(): Promise<void> {
    try {
      const [warehouses, open] = await Promise.all([firstValueFrom(this.api.warehouses()), firstValueFrom(this.api.openReceptions())]);
      this.warehouses.set(warehouses);
      this.openReceptions.set(open);
    } catch {
      this.loadError.set(COPY.errors.load);
    }
  }

  cancel(): void {
    void this.router.navigate(['/inventario/ingreso']);
  }

  // ---------- 1) Armar la tanda ----------

  async search(): Promise<void> {
    const text = cleanVinText(this.query());
    if (!canSearchVin(text)) {
      this.searchHint.set(COPY.tooShort);
      return;
    }
    this.searchHint.set(null);
    this.searching.set(true);
    try {
      const found = await firstValueFrom(this.api.receivableArrivals(text));
      this.results.set(found);
      this.searched.set(true);
      // Un solo resultado (escaneado o escrito) es el vehículo: se agrega directo, sin pedir otro toque.
      if (found.length === 1) {
        this.add(found[0], true);
      }
    } catch (error) {
      this.searchHint.set(receptionErrorMessage(error));
    } finally {
      this.searching.set(false);
    }
  }

  onScanned(text: string): void {
    this.scanning.set(false);
    this.query.set(cleanVinText(text));
    void this.search();
  }

  isAdded(arrival: Arrival): boolean {
    return this.items().some((item) => item.key === arrival.id);
  }

  add(arrival: Arrival, clearSearch = false): void {
    if (this.isAdded(arrival)) {
      this.toast.set(null);
      return;
    }
    this.items.update((items) => [
      ...items,
      {
        key: arrival.id,
        vin: arrival.vin,
        label: label(arrival.brand, arrival.model),
        arrival,
        state: 'pending',
        draft: newDraft(arrival),
        receptionId: null,
        place: '',
      },
    ]);
    this.toast.set(ENTRY_COPY.added(splitVin(arrival.vin).tail));
    if (clearSearch) {
      this.query.set('');
      this.results.set([]);
      this.searched.set(false);
    }
  }

  removeItem(key: string): void {
    this.items.update((items) => items.filter((item) => !(item.key === key && item.state === 'pending')));
    if (this.currentKey() === key) {
      this.currentKey.set(null);
      if (this.step() === 'details') {
        if (this.items().length === 0) {
          this.step.set('vehicles');
          this.scrollToTop();
        } else {
          this.advance(null);
        }
      }
    }
  }

  /** Retoma los ingresos que quedaron guardados sin cerrar: van directo a confirmar. */
  resumeOpen(): void {
    const resumed: EntryItem[] = this.openReceptions()
      .filter((reception) => !this.items().some((item) => item.receptionId === reception.id))
      .map((reception) => ({
        key: reception.id,
        vin: reception.vin,
        label: label(reception.brand, reception.model),
        arrival: null,
        state: 'saved' as const,
        draft: { locationId: '', boxId: '', mileage: '', notes: '', checklist: emptyChecklist(), photos: {}, detailPhotos: [] },
        receptionId: reception.id,
        place: [reception.locationName, reception.boxName].filter(Boolean).join(' · '),
      }));
    this.items.update((items) => [...items, ...resumed]);
    this.step.set('confirm');
  }

  goToDetails(): void {
    const first = nextPendingKey(this.items(), null);
    if (first) {
      void this.select(first);
    } else {
      this.step.set('confirm');
    }
  }

  // ---------- 2) Datos de cada vehículo ----------

  async select(key: string): Promise<void> {
    const item = this.items().find((candidate) => candidate.key === key);
    if (!item || item.state !== 'pending') {
      return;
    }
    this.currentKey.set(key);
    this.step.set('details');
    this.tab.set('checklist');
    this.scrollToTop();
    this.detailsError.set(null);
    this.toast.set(null);
    await this.ensureLocations(item);
  }

  /** Carga las ubicaciones de la bodega del vehículo y deja elegida la que dijo el DMS. */
  private async ensureLocations(item: EntryItem): Promise<void> {
    const warehouse = this.warehouses().find((w) => w.dmsId === item.arrival?.warehouseDmsId);
    if (!warehouse) {
      return;
    }
    try {
      if (!this.locationsByWarehouse()[warehouse.id]) {
        const all = await firstValueFrom(this.api.locations(warehouse.id));
        const active = all.filter((l) => l.isActive).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
        this.locationsByWarehouse.update((current) => ({ ...current, [warehouse.id]: active }));
      }
      const active = this.locationsByWarehouse()[warehouse.id];
      if (!item.draft.locationId) {
        // La que dijo el DMS; si no hay, y la bodega solo tiene una, esa.
        const suggested = active.find((l) => l.dmsCode === item.arrival?.locationDmsCode) ?? (active.length === 1 ? active[0] : null);
        if (suggested && this.currentKey() === item.key) {
          await this.setLocation(suggested.id);
        }
      } else {
        await this.loadBoxes(item.draft.locationId);
      }
    } catch (error) {
      this.detailsError.set(receptionErrorMessage(error));
    }
  }

  private async loadBoxes(locationId: string): Promise<void> {
    if (this.boxesByLocation()[locationId]) {
      return;
    }
    const all = await firstValueFrom(this.api.boxes(locationId));
    const active = all.filter((b) => b.isActive).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    this.boxesByLocation.update((current) => ({ ...current, [locationId]: active }));
  }

  patchDraft(patch: Partial<Draft>): void {
    const key = this.currentKey();
    this.items.update((items) => items.map((item) => (item.key === key ? { ...item, draft: { ...item.draft, ...patch } } : item)));
  }

  /** Al elegir una ubicación se ofrecen solo los box de esa ubicación. */
  async setLocation(id: string): Promise<void> {
    this.patchDraft({ locationId: id, boxId: '' });
    if (!id) {
      return;
    }
    try {
      await this.loadBoxes(id);
    } catch (error) {
      this.detailsError.set(receptionErrorMessage(error));
    }
  }

  /** Cuántas fotos se eligieron del vehículo en curso. */
  readonly photoCount = computed(() => Object.keys(this.draft()?.photos ?? {}).length);

  /** Muestra la foto elegida en esa posición; se sube al guardar el vehículo. */
  setPhoto(key: VehiclePhotoKey, file: File | null | undefined): void {
    const draft = this.draft();
    if (!file || !draft || !this.fits(file)) {
      return;
    }
    this.patchDraft({ photos: { ...draft.photos, [key]: this.toPhoto(file) } });
  }

  removePhoto(key: VehiclePhotoKey): void {
    const draft = this.draft();
    if (draft) {
      const photos = { ...draft.photos };
      delete photos[key];
      this.patchDraft({ photos });
    }
  }

  /** «Subir varias a la vez»: reparte las fotos en las vistas que están vacías, en orden; las que sobran son de detalle. */
  addPhotos(files: FileList | File[] | null | undefined): void {
    const draft = this.draft();
    const list = Array.from(files ?? []).filter((file) => file.type === '' || file.type.startsWith('image/')).filter((file) => this.fits(file));
    if (!draft || list.length === 0) {
      return;
    }
    const photos = { ...draft.photos };
    const extra: GuideFile[] = [];
    for (const file of list) {
      const free = this.photoSlots.find((slot) => !photos[slot.key]);
      if (free) {
        photos[free.key] = this.toPhoto(file);
      } else {
        extra.push(this.toPhoto(file));
      }
    }
    this.patchDraft({ photos, detailPhotos: [...draft.detailPhotos, ...extra] });
  }

  addDetailPhoto(file: File | null | undefined): void {
    const draft = this.draft();
    if (file && draft && this.fits(file)) {
      this.patchDraft({ detailPhotos: [...draft.detailPhotos, this.toPhoto(file)] });
    }
  }

  removeDetailPhoto(index: number): void {
    const draft = this.draft();
    if (draft) {
      this.patchDraft({ detailPhotos: draft.detailPhotos.filter((_, i) => i !== index) });
    }
  }

  clearPhotos(): void {
    this.patchDraft({ photos: {}, detailPhotos: [] });
  }

  /** Si el archivo pasa el tope, avisa y no se toma. */
  private fits(file: File): boolean {
    const alert = fileSizeAlert(file);
    this.fileAlert.set(alert);
    return alert === null;
  }

  private toPhoto(file: File): GuideFile {
    const url = URL.createObjectURL(file);
    this.createdUrls.push(url);
    return { name: file.name, url, isPdf: false, file };
  }

  /** Marca o desmarca que un ítem del checklist llegó. */
  toggleCheck(key: ChecklistItemKey): void {
    const checklist = this.draft()?.checklist;
    if (!checklist) {
      return;
    }
    const items = { ...checklist.items };
    if (items[key]) {
      delete items[key];
    } else {
      items[key] = true;
    }
    this.patchChecklist({ items });
  }

  /** «Todo llegó»: marca los 11 puntos de la lista. Las copias de llaves se cuentan aparte. */
  markAllArrived(): void {
    this.patchChecklist({ items: allArrivedItems() });
  }

  /** «Limpiar»: deja el checklist como al empezar (el texto de otros accesorios se queda). */
  clearChecklist(): void {
    this.patchChecklist({ items: {}, keyCopies: '' });
  }

  patchChecklist(patch: Partial<ChecklistDraft>): void {
    const checklist = this.draft()?.checklist;
    if (checklist) {
      this.patchDraft({ checklist: { ...checklist, ...patch } });
    }
  }

  // ---------- 3) La guía de la tanda ----------

  /** Al salir del campo se ve el número como se guardará (sin espacios y en mayúsculas). */
  normalizeGuideNumber(): void {
    this.guideNumber.set(cleanCode(this.guideNumber()));
  }

  /** Muestra el archivo elegido y, si es una foto, lee sus VIN con OCR para compararlos con la tanda. */
  async onGuideFile(file: File | null | undefined): Promise<void> {
    if (!file || !this.fits(file)) {
      return;
    }
    const url = URL.createObjectURL(file);
    this.createdUrls.push(url);
    this.guideFile.set({ name: file.name, url, isPdf: file.type === 'application/pdf', file });
    this.guideVins.set([]);
    this.guideReadNote.set(null);
    this.closeError.set(null);
    const token = ++this.guideReadToken;
    this.guideReading.set(true);
    this.guideProgress.set(0);
    try {
      const vins = await this.guideReader.readVins(file, (fraction) => token === this.guideReadToken && this.guideProgress.set(fraction));
      if (token === this.guideReadToken) {
        this.guideVins.set(vins);
        this.guideReadNote.set(vins.length === 0 ? ENTRY_COPY.guideNoVinsRead : null);
      }
    } catch (error) {
      if (token === this.guideReadToken) {
        this.guideReadNote.set(error instanceof GuideReadError && error.reason === 'pdf_unsupported' ? ENTRY_COPY.guidePdfNote : ENTRY_COPY.guideReadFailed);
      }
    } finally {
      if (token === this.guideReadToken) {
        this.guideReading.set(false);
      }
    }
  }

  /** Quita el archivo de la guía y lo que se leyó de él. */
  removeGuideFile(): void {
    this.guideReadToken++;
    this.guideFile.set(null);
    this.guideVins.set([]);
    this.guideReading.set(false);
    this.guideReadNote.set(null);
    this.guideVinHint.set(null);
  }

  /** Agrega a mano un VIN que figura en la guía (por si el OCR no lo leyó). */
  addGuideVin(): void {
    const vin = canonicalVin(this.guideVinInput());
    if (!canSearchVin(vin) || vin.length < 16 || vin.length > 18) {
      this.guideVinHint.set(ENTRY_COPY.guideVinInvalid);
      return;
    }
    this.guideVinHint.set(null);
    if (!this.guideVins().includes(vin)) {
      this.guideVins.update((vins) => [...vins, vin]);
    }
    this.guideVinInput.set('');
  }

  removeGuideVin(vin: string): void {
    this.guideVins.update((vins) => vins.filter((candidate) => candidate !== vin));
  }

  /** Acepta la corrección propuesta: el VIN mal leído pasa a ser el de la tanda. */
  useSuggestion(suggestion: VinSuggestion): void {
    this.guideVins.update((vins) => vins.map((vin) => (vin === suggestion.read ? canonicalVin(suggestion.expected) : vin)));
  }

  /** ¿Este VIN de la tanda figura en la guía? */
  inGuide(vin: string): boolean {
    return this.comparison().matched.includes(vin);
  }

  async save(): Promise<void> {
    const item = this.current();
    if (!item?.arrival || !this.canSave()) {
      return;
    }
    this.saving.set(true);
    this.detailsError.set(null);
    try {
      const draft = item.draft;
      const mileage = draft.mileage.trim();
      const reception = await firstValueFrom(
        this.api.receiveArrival(item.arrival.id, {
          locationId: draft.locationId,
          boxId: draft.boxId || null,
          mileage: mileage === '' ? null : Number(mileage),
          notes: draft.notes.trim() || null,
          checklist: toChecklistPayload(draft.checklist),
        }),
      );
      await this.uploadPhotos(reception.id, item.vin, draft);
      const location = this.locations().find((l) => l.id === reception.locationId);
      const box = this.boxes().find((b) => b.id === reception.boxId);
      const saved: EntryItem = {
        ...item,
        state: 'saved',
        receptionId: reception.id,
        place: [location?.name, box?.name].filter(Boolean).join(' · '),
      };
      this.items.update((items) => items.map((candidate) => (candidate.key === item.key ? saved : candidate)));
      this.advance(item.key);
    } catch (error) {
      // 409: otra persona lo registró primero; se puede quitar de la tanda y seguir con los demás.
      this.detailsError.set(error instanceof HttpErrorResponse && error.status === 409 ? COPY.errors.taken : receptionErrorMessage(error));
    } finally {
      this.saving.set(false);
    }
  }

  /** Sube las fotos de una en una. Un fallo no deshace el ingreso: se avisa y se pueden agregar desde su ficha. */
  private async uploadPhotos(receptionId: string, vin: string, draft: Draft): Promise<void> {
    const photos = [
      ...this.photoSlots.map((slot) => ({ slot: slot.key as VehiclePhotoKey | undefined, file: draft.photos[slot.key]?.file })),
      ...draft.detailPhotos.map((photo) => ({ slot: undefined, file: photo.file })),
    ];
    let failed = 0;
    for (const { slot, file } of photos) {
      if (!file) continue;
      try {
        const prepared = await this.photoPreparer.prepare(file);
        await firstValueFrom(this.api.uploadReceptionPhoto(receptionId, prepared, slot));
      } catch {
        failed++;
      }
    }
    if (failed > 0) {
      this.photoWarning.set(ENTRY_COPY.photosFailed(splitVin(vin).tail, failed));
    }
  }

  /** Pasa al siguiente vehículo pendiente; si no queda ninguno, a confirmar. */
  private advance(fromKey: string | null): void {
    const next = nextPendingKey(this.items(), fromKey);
    if (next) {
      void this.select(next);
    } else {
      this.currentKey.set(null);
      this.step.set('confirm');
      this.scrollToTop();
    }
  }

  /** Pasa a la pestaña siguiente (o, en la última, guarda el vehículo). */
  primaryAction(): void {
    if (this.isLastTab()) {
      void this.save();
    } else {
      this.goToTab(TABS[this.tabIndex() + 1]);
    }
  }

  /** «←» del pie. */
  goBack(): void {
    if (this.tabIndex() === 0) {
      this.backToVehicles();
    } else {
      this.previousTab();
    }
  }

  previousTab(): void {
    if (this.tabIndex() > 0) {
      this.goToTab(TABS[this.tabIndex() - 1]);
    }
  }

  goToTab(tab: Tab): void {
    this.tab.set(tab);
    this.scrollToTabs();
  }

  /** Vuelve arriba al cambiar de paso o de vehículo: si no, se queda a media pantalla de lo anterior. */
  private scrollToTop(): void {
    document.querySelector('main')?.scrollTo?.({ top: 0 });
  }

  /** Deja a la vista el inicio del panel de pestañas (el contenido nuevo empieza arriba). */
  private scrollToTabs(): void {
    setTimeout(() => document.getElementById('entry-tabs')?.scrollIntoView?.({ block: 'start', behavior: 'smooth' }));
  }

  /** Salta a confirmar con lo ya guardado, dejando fuera los vehículos que no se pudieron completar. */
  goToConfirm(): void {
    this.currentKey.set(null);
    this.detailsError.set(null);
    this.step.set('confirm');
    this.scrollToTop();
  }

  backToVehicles(): void {
    this.detailsError.set(null);
    this.step.set('vehicles');
    this.scrollToTop();
  }

  // ---------- 3) Confirmar y cerrar ----------

  async closeRegistration(): Promise<void> {
    const ids = this.savedItems()
      .map((item) => item.receptionId)
      .filter((id): id is string => !!id);
    if (ids.length === 0 || this.closing() || this.guideBlocked()) {
      return;
    }
    this.closing.set(true);
    this.closeError.set(null);
    try {
      // Con número, la guía se vincula a todas las recepciones de la tanda; sin número se cierran tal cual.
      const deliveryNoteNumber = cleanCode(this.guideNumber());
      // Con el archivo de la guía, el servidor vuelve a comprobar que sus VIN son exactamente los de la tanda.
      const guide = this.guideFile();
      if (guide && !deliveryNoteNumber) {
        this.closeError.set(ENTRY_COPY.guideNeedsNumber);
        return;
      }
      const result = await firstValueFrom(
        this.api.completeReceptions({
          receptionIds: ids,
          ...(deliveryNoteNumber ? { deliveryNoteNumber } : {}),
          ...(this.guideFile() ? { guideVins: this.guideVins() } : {}),
        }),
      );
      if (guide?.file && result.deliveryNoteId) {
        await this.uploadGuide(result.deliveryNoteId, guide.file, guide.isPdf);
      }
      this.closedCount.set(ids.length);
      this.step.set('done');
    } catch (error) {
      this.closeError.set(receptionErrorMessage(error));
    } finally {
      this.closing.set(false);
    }
  }

  /** El registro ya está cerrado: un fallo aquí solo avisa. */
  private async uploadGuide(deliveryNoteId: string, file: File, isPdf: boolean): Promise<void> {
    try {
      const body = isPdf ? file : await this.photoPreparer.prepare(file, 2400);
      await firstValueFrom(this.api.uploadGuideFile(deliveryNoteId, body, file.name));
    } catch {
      this.photoWarning.set(ENTRY_COPY.guideNotSaved);
    }
  }

  newEntry(): void {
    this.items.set([]);
    this.currentKey.set(null);
    this.query.set('');
    this.results.set([]);
    this.searched.set(false);
    this.toast.set(null);
    this.closeError.set(null);
    this.photoWarning.set(null);
    this.guideNumber.set('');
    this.removeGuideFile();
    this.step.set('vehicles');
    void this.loadStart();
  }

  backToList(): void {
    this.cancel();
  }
}
