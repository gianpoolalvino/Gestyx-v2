import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { MessageModule } from 'primeng/message';
import { firstValueFrom } from 'rxjs';
import { CHECKLIST_GROUPS, CHECKLIST_TOTAL, VEHICLE_PHOTO_SLOTS } from '@gestyx/contracts-inventory';
import type { ReceptionDetail, ReceptionEventItem, ReceptionPhoto } from '@gestyx/contracts-inventory';
import { InventoryApi } from '../warehouses/inventory-api';
import { ChecklistEditor } from './checklist-editor';
import { ChecklistDraft, emptyChecklist, isKeyCopiesInvalid, isMileageInvalid, toChecklistPayload } from './entry-flow';
import { DETAIL_COPY, receptionErrorMessage } from './reception-copy';
import { PhotoPreparer, fileSizeAlert } from '@gestyx/web-files';
import { colorDot, formatWhen, timeAgo } from './reception-view';
import { splitVin } from './vin-input';

/** Un punto del checklist tal como se mostró al recibir: llegó o no. */
export interface ChecklistRow {
  key: string;
  label: string;
  /** `present` = llegó; `missing` = se marcó que no llegó; `unknown` = no se contestó. */
  status: 'present' | 'missing' | 'unknown';
}

/** Un paso del historial de un ingreso. */
export interface TimelineEntry {
  id: string;
  text: string;
  at: string;
  by: string | null;
  tone: 'blue' | 'teal' | 'yellow';
  notes: string | null;
}

/** Cuántos puntos llegaron: lo marcado y «Llaves» si se contó al menos una copia. */
export function arrivedInDetail(detail: ReceptionDetail): number {
  const checklist = detail.checklist;
  if (!checklist) {
    return 0;
  }
  const arrived = Object.values(checklist.items).filter((value) => value === true).length;
  return arrived + ((checklist.keyCopies ?? 0) > 0 ? 1 : 0);
}

/**
 * Un ingreso en su propia pantalla: el vehículo, dónde quedó, el checklist con que se recibió, su guía de remisión
 * (con los otros vehículos que vinieron en ella: una guía → varios vehículos) y su historial. Solo se mira; no se edita.
 */
@Component({
  selector: 'gx-reception-detail-page',
  imports: [ButtonModule, ChecklistEditor, DialogModule, MessageModule],
  templateUrl: './reception-detail-page.html',
})
export class ReceptionDetailPage {
  private readonly api = inject(InventoryApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly copy = DETAIL_COPY;
  protected readonly splitVin = splitVin;
  protected readonly colorDot = colorDot;
  protected readonly checklistTotal = CHECKLIST_TOTAL;

  readonly detail = signal<ReceptionDetail | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly notFound = signal(false);
  readonly copied = signal(false);

  // Corregir datos (ventana): se llena con lo que hay y solo se manda lo que cambió.
  readonly editing = signal(false);
  readonly saving = signal(false);
  readonly editError = signal<string | null>(null);
  readonly editMileage = signal('');
  readonly editNotes = signal('');
  readonly editChecklist = signal<ChecklistDraft>(emptyChecklist());
  readonly editMileageInvalid = computed(() => isMileageInvalid(this.editMileage()));
  readonly editCanSave = computed(() => !this.saving() && !this.editMileageInvalid() && !isKeyCopiesInvalid(this.editChecklist().keyCopies));

  private currentId: string | null = null;
  /** Para ignorar una respuesta vieja si se cambia de ingreso antes de que llegue. */
  private requestToken = 0;

  /** Los puntos del checklist por grupo, ya con su etiqueta y si llegaron. */
  readonly checklistGroups = computed(() => {
    const checklist = this.detail()?.checklist;
    if (!checklist) {
      return [];
    }
    return CHECKLIST_GROUPS.map((group) => ({
      key: group.key,
      label: group.label,
      rows: group.items.map((item): ChecklistRow => ({ key: item.key, label: item.label, status: checklist.items[item.key] === true ? 'present' : checklist.items[item.key] === false ? 'missing' : 'unknown' })),
    }));
  });
  readonly arrived = computed(() => {
    const detail = this.detail();
    return detail ? arrivedInDetail(detail) : 0;
  });
  readonly keyCopies = computed(() => this.detail()?.checklist?.keyCopies ?? null);
  /** Lo que se marcó como «no llegó» (y «Llaves» si se contaron 0 copias). */
  readonly missing = computed(() => {
    const checklist = this.detail()?.checklist;
    if (!checklist) {
      return [];
    }
    const names = this.checklistGroups().flatMap((group) => group.rows.filter((row) => row.status === 'missing').map((row) => row.label));
    return checklist.keyCopies === 0 ? [DETAIL_COPY.keysName, ...names] : names;
  });

  /** El historial completo: lo que anotó el diario del vehículo más los pasos que se deducen del ingreso (checklist, guía, cierre). */
  readonly timeline = computed<TimelineEntry[]>(() => {
    const d = this.detail();
    if (!d) {
      return [];
    }
    const entries: TimelineEntry[] = d.events.map((event) => ({ id: event.id, text: this.eventText(event), at: event.occurredAt, by: event.actorEmail, tone: 'blue', notes: event.notes }));
    if (d.checklist) {
      const missing = this.missing();
      entries.push({ id: 'checklist', text: DETAIL_COPY.historyChecklist(this.arrived(), CHECKLIST_TOTAL, missing), at: d.receivedAt, by: d.receivedByEmail, tone: missing.length > 0 ? 'yellow' : 'teal', notes: null });
    }
    if (d.deliveryNote) {
      entries.push({ id: 'guide', text: DETAIL_COPY.historyGuide(d.deliveryNote.number), at: d.deliveryNote.createdAt, by: d.deliveryNote.uploadedByEmail, tone: 'teal', notes: null });
    }
    if (d.completedAt) {
      entries.push({ id: 'closed', text: DETAIL_COPY.historyClosed, at: d.completedAt, by: null, tone: 'teal', notes: null });
    }
    // Por hora; a la misma hora se respeta el orden en que se armó (el diario primero).
    return entries.map((entry, index) => ({ entry, index })).sort((a, b) => new Date(a.entry.at).getTime() - new Date(b.entry.at).getTime() || a.index - b.index).map(({ entry }) => entry);
  });

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const id = params.get('id');
      if (id && id !== this.currentId) {
        this.currentId = id;
        void this.load(id);
      }
    });
  }

  private readonly photoPreparer = inject(PhotoPreparer);
  readonly uploading = signal(false);
  readonly uploadError = signal<string | null>(null);
  readonly fileAlert = signal<string | null>(null);
  readonly guideError = signal<string | null>(null);

  /** Sube el archivo que le falta a la guía de este ingreso. */
  async addGuideFile(file: File | null | undefined): Promise<void> {
    const noteId = this.detail()?.deliveryNote?.id;
    if (!noteId || !file || this.uploading()) {
      return;
    }
    this.fileAlert.set(fileSizeAlert(file));
    if (this.fileAlert()) {
      return;
    }
    this.uploading.set(true);
    this.guideError.set(null);
    try {
      const body = file.type === 'application/pdf' ? file : await this.photoPreparer.prepare(file, 2400);
      await firstValueFrom(this.api.uploadGuideFile(noteId, body, file.name));
      await this.load();
    } catch {
      this.guideError.set(this.copy.guideUploadError);
    } finally {
      this.uploading.set(false);
    }
  }

  protected photoUrl(receptionId: string, photo: ReceptionPhoto): string {
    return `/api/receptions/${receptionId}/photos/${photo.id}`;
  }

  protected photoLabel(photo: ReceptionPhoto): string {
    return VEHICLE_PHOTO_SLOTS.find((slot) => slot.key === photo.slot)?.label ?? this.copy.photoDetail;
  }

  /** Agrega fotos de detalle a un ingreso ya guardado. */
  async addPhotos(files: FileList | null): Promise<void> {
    const id = this.detail()?.id;
    const list = Array.from(files ?? []);
    if (!id || list.length === 0 || this.uploading()) {
      return;
    }
    this.uploading.set(true);
    this.uploadError.set(null);
    this.fileAlert.set(null);
    for (const file of list) {
      const alert = fileSizeAlert(file);
      if (alert) {
        this.fileAlert.set(alert);
        continue;
      }
      try {
        await firstValueFrom(this.api.uploadReceptionPhoto(id, await this.photoPreparer.prepare(file)));
      } catch {
        this.uploadError.set(this.copy.photosError);
      }
    }
    this.uploading.set(false);
    await this.load();
  }

  async load(id: string | null = this.currentId): Promise<void> {
    if (!id) {
      return;
    }
    const token = ++this.requestToken;
    this.loading.set(true);
    this.error.set(null);
    this.notFound.set(false);
    try {
      const detail = await firstValueFrom(this.api.receptionDetail(id));
      if (token === this.requestToken) {
        this.detail.set(detail);
      }
    } catch (error) {
      if (token === this.requestToken) {
        this.detail.set(null);
        if (error instanceof HttpErrorResponse && (error.status === 404 || error.status === 400)) {
          this.notFound.set(true);
        } else {
          this.error.set(receptionErrorMessage(error));
        }
      }
    } finally {
      if (token === this.requestToken) {
        this.loading.set(false);
      }
    }
  }

  back(): void {
    void this.router.navigate(['/inventario/ingreso']);
  }

  /** Abre otro vehículo de la misma guía. */
  openReception(id: string): void {
    void this.router.navigate(['/inventario/ingreso', id]);
  }

  async copyVin(): Promise<void> {
    const vin = this.detail()?.vin;
    if (!vin) {
      return;
    }
    try {
      await navigator.clipboard.writeText(vin);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 1500);
    } catch {
      // sin permiso del portapapeles: no pasa nada
    }
  }

  /** Un solo formato de fecha en toda la pantalla: «18 dic 2026, 14:19». */
  protected when(iso: string | null): string {
    return iso ? formatWhen(iso) : this.copy.none;
  }

  protected ago(iso: string): string {
    return timeAgo(iso);
  }

  /** La frase de un hecho del historial. */
  /** Abre la ventana de corrección con los datos actuales. */
  openEdit(): void {
    const d = this.detail();
    if (!d) {
      return;
    }
    this.editMileage.set(d.mileage === null ? '' : String(d.mileage));
    this.editNotes.set(d.notes ?? '');
    this.editChecklist.set({
      items: Object.fromEntries(Object.entries(d.checklist?.items ?? {}).filter(([, value]) => value === true)),
      keyCopies: d.checklist?.keyCopies == null ? '' : String(d.checklist.keyCopies),
      otherAccessories: d.checklist?.otherAccessories ?? '',
    });
    this.editError.set(null);
    this.editing.set(true);
  }

  closeEdit(): void {
    if (!this.saving()) {
      this.editing.set(false);
    }
  }

  /** Guarda la corrección. Se manda todo lo editable; el servidor descarta lo que no cambió y solo anota lo que sí. */
  async saveEdit(): Promise<void> {
    const d = this.detail();
    if (!d || !this.editCanSave()) {
      return;
    }
    const mileage = this.editMileage().trim();
    this.saving.set(true);
    this.editError.set(null);
    try {
      const updated = await firstValueFrom(
        this.api.updateReception(d.id, { mileage: mileage === '' ? null : Number(mileage), notes: this.editNotes().trim() || null, checklist: toChecklistPayload(this.editChecklist()) }),
      );
      this.detail.set(updated);
      this.editing.set(false);
    } catch (error) {
      this.editError.set(receptionErrorMessage(error));
    } finally {
      this.saving.set(false);
    }
  }

  protected eventText(event: ReceptionEventItem): string {
    if (event.type === 'reception_edited') {
      return this.copy.eventEdited;
    }
    if (event.type === 'transfer_sent') {
      const from = event.fromLocationName ? [event.fromLocationName, event.fromBoxName].filter(Boolean).join(' · ') : this.copy.none;
      return this.copy.eventTransferSent(from, [event.toLocationName, event.toBoxName].filter(Boolean).join(' · ') || this.copy.none);
    }
    if (event.type === 'transfer_received') {
      return this.copy.eventTransferReceived(event.toLocationName ?? this.copy.none);
    }
    if (event.type === 'received') {
      return this.copy.eventReceived([event.toLocationName, event.toBoxName].filter(Boolean).join(' · ') || this.copy.none);
    }
    return this.copy.eventBox(event.fromBoxName ?? this.copy.noBox, event.toBoxName ?? this.copy.noBox);
  }
}
