import { AfterViewInit, Component, ElementRef, OnDestroy, output, signal, viewChild } from '@angular/core';
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import { COPY } from './reception-copy';

/** Los formatos con los que vienen los VIN: QR, y los códigos de barras habituales de parabrisas y puerta. */
const FORMATS = [BarcodeFormat.QR_CODE, BarcodeFormat.CODE_128, BarcodeFormat.CODE_39, BarcodeFormat.DATA_MATRIX, BarcodeFormat.PDF_417];

/**
 * Pantalla completa con la cámara trasera. Emite el texto leído (para un QR, el VIN) y se detiene sola.
 * La cámara solo funciona en una conexión segura (https o localhost); si no se puede abrir, lo explica
 * y deja escribir el VIN.
 */
@Component({
  selector: 'gx-vin-scanner',
  template: `
    <div class="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white" role="dialog" aria-modal="true" [attr.aria-label]="copy.scannerTitle">
      <header class="flex h-14 shrink-0 items-center gap-3 px-4">
        <button type="button" class="flex size-11 items-center justify-center rounded-full" [attr.aria-label]="copy.scannerTypeInstead" (click)="cancelled.emit()">
          <i class="pi pi-arrow-left text-xl"></i>
        </button>
        <h2 class="text-lg font-semibold">{{ copy.scannerTitle }}</h2>
      </header>

      <div class="relative flex-1 overflow-hidden">
        <video #video class="absolute inset-0 size-full object-cover" playsinline muted></video>
        <!-- Marco de lectura -->
        <div class="pointer-events-none absolute inset-0 flex items-center justify-center p-8">
          <div class="relative h-40 w-full max-w-sm rounded-2xl border-2 border-white/90 shadow-[0_0_0_9999px_rgba(2,6,23,0.55)]">
            <div class="absolute inset-x-4 top-1/2 h-0.5 -translate-y-1/2 bg-red-500"></div>
          </div>
        </div>
      </div>

      <footer class="flex shrink-0 flex-col items-center gap-3 px-4 pb-6 pt-4 text-center">
        @if (error(); as message) {
          <p class="rounded-lg bg-red-950/80 px-3 py-2 text-sm" role="alert">{{ message }}</p>
        } @else {
          <p class="text-lg font-medium">{{ copy.scannerHint }}</p>
          <p class="text-sm text-slate-300">{{ copy.scannerHelp }}</p>
        }
        <button type="button" class="h-12 w-full max-w-sm rounded-lg border border-white/70 px-4 text-base font-semibold" (click)="cancelled.emit()">
          {{ copy.scannerTypeInstead }}
        </button>
      </footer>
    </div>
  `,
})
export class VinScanner implements AfterViewInit, OnDestroy {
  protected readonly copy = COPY;
  /** El texto leído del código. */
  readonly scanned = output<string>();
  /** La persona prefiere escribir el VIN (o volvió atrás). */
  readonly cancelled = output<void>();
  protected readonly error = signal<string | null>(null);

  private readonly video = viewChild.required<ElementRef<HTMLVideoElement>>('video');
  private controls: IScannerControls | null = null;
  private finished = false;

  async ngAfterViewInit(): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      this.error.set(COPY.cameraInsecure);
      return;
    }
    try {
      const hints = new Map([[DecodeHintType.POSSIBLE_FORMATS, FORMATS]]);
      const reader = new BrowserMultiFormatReader(hints);
      const controls = await reader.decodeFromConstraints(
        { video: { facingMode: { ideal: 'environment' } } },
        this.video().nativeElement,
        (result) => {
          if (result && !this.finished) {
            this.finished = true;
            navigator.vibrate?.(80);
            this.stop();
            this.scanned.emit(result.getText());
          }
        },
      );
      if (this.finished) {
        controls.stop(); // se cerró o ya leyó algo mientras la cámara terminaba de abrirse
      } else {
        this.controls = controls;
      }
    } catch {
      this.error.set(COPY.cameraBlocked);
    }
  }

  ngOnDestroy(): void {
    this.finished = true;
    this.stop();
  }

  private stop(): void {
    this.controls?.stop();
    this.controls = null;
  }
}
