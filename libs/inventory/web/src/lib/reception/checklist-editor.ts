import { Component, computed, input, output } from '@angular/core';
import { CHECKLIST_GROUPS, ChecklistItemKey } from '@gestyx/contracts-inventory';
import { ChecklistDraft, allArrivedItems, arrivedCount, checklistTotal, isKeyCopiesInvalid } from './entry-flow';
import { ENTRY_COPY } from './reception-copy';

/**
 * El checklist de ingreso para llenar: un botón marcable por cada punto («llegó»), «Todo llegó» / «Limpiar», las copias
 * de llaves y otros accesorios. No guarda nada: avisa cada cambio con `valueChange` y quien lo usa decide cuándo guardar.
 */
@Component({
  selector: 'gx-checklist-editor',
  template: `
    <div class="flex flex-col gap-5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <p class="text-sm text-muted-color" aria-live="polite">{{ copy.checklistSummary(arrived(), total) }}</p>
        <div class="flex items-center gap-1">
          <button type="button" class="min-h-10 cursor-pointer rounded-lg border border-brand-teal px-3 text-sm font-semibold text-brand-teal" (click)="markAll()">✓ {{ copy.allArrived }}</button>
          <button type="button" class="min-h-10 cursor-pointer rounded-lg px-3 text-sm font-semibold text-brand-blue" (click)="clear()">{{ copy.clearAll }}</button>
        </div>
      </div>

      @for (group of groups; track group.key; let first = $first) {
        <fieldset class="flex flex-col gap-2">
          <legend class="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-color">{{ group.label }}</legend>
          <div class="flex flex-wrap gap-2">
            @if (first) {
              <div class="inline-flex min-h-11 items-center gap-2 rounded-full border px-3" [class]="keysCounted() ? 'border-brand-teal bg-brand-teal/10' : 'border-surface-300 dark:border-surface-700'">
                <label [for]="idPrefix() + '-key-copies'" class="text-sm">{{ copy.keysLabel }}</label>
                <input
                  [id]="idPrefix() + '-key-copies'"
                  class="h-8 w-14 rounded-md border bg-surface-0 px-2 text-center text-sm dark:bg-surface-900"
                  [class]="keyCopiesInvalid() ? 'border-red-500' : 'border-surface-300 dark:border-surface-700'"
                  type="text"
                  inputmode="numeric"
                  autocomplete="off"
                  placeholder="0"
                  [value]="value().keyCopies"
                  (input)="patch({ keyCopies: $any($event.target).value })"
                />
                <span class="text-xs text-muted-color">{{ copy.keysCopies }}</span>
              </div>
            }
            @for (check of group.items; track check.key) {
              @let on = value().items[check.key] === true;
              <button
                type="button"
                role="checkbox"
                class="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-3 text-sm"
                [class]="on ? 'border-brand-teal bg-brand-teal/10 font-semibold' : 'border-surface-300 dark:border-surface-700'"
                [attr.aria-checked]="on"
                (click)="toggle(check.key)"
              >
                <span class="flex size-5 shrink-0 items-center justify-center rounded border" [class]="on ? 'border-brand-teal bg-brand-teal text-white' : 'border-surface-400'">
                  @if (on) {
                    <i class="pi pi-check text-[10px]"></i>
                  }
                </span>
                {{ check.label }}
              </button>
            }
          </div>
        </fieldset>
      }
      @if (keyCopiesInvalid()) {
        <p class="-mt-3 text-sm text-red-600 dark:text-red-400" role="alert">{{ copy.keysCopiesInvalid }}</p>
      }

      <div class="flex flex-col gap-1">
        <label [for]="idPrefix() + '-other'" class="text-xs font-semibold uppercase text-muted-color">{{ copy.otherAccessories }}</label>
        <input
          [id]="idPrefix() + '-other'"
          class="h-12 w-full rounded-lg border border-surface-300 bg-surface-0 px-3 text-base dark:border-surface-700 dark:bg-surface-900"
          type="text"
          autocomplete="off"
          maxlength="300"
          [placeholder]="copy.otherAccessoriesPlaceholder"
          [value]="value().otherAccessories"
          (input)="patch({ otherAccessories: $any($event.target).value })"
        />
      </div>
    </div>
  `,
})
export class ChecklistEditor {
  readonly value = input.required<ChecklistDraft>();
  /** Para que los campos de dos editores en la misma pantalla no repitan `id`. */
  readonly idPrefix = input('checklist');
  readonly valueChange = output<ChecklistDraft>();

  protected readonly copy = ENTRY_COPY;
  protected readonly groups = CHECKLIST_GROUPS;
  protected readonly total = checklistTotal;
  protected readonly arrived = computed(() => arrivedCount(this.value()));
  protected readonly keyCopiesInvalid = computed(() => isKeyCopiesInvalid(this.value().keyCopies));
  protected readonly keysCounted = computed(() => {
    const copies = this.value().keyCopies.trim();
    return copies !== '' && !this.keyCopiesInvalid() && copies !== '0';
  });

  protected patch(change: Partial<ChecklistDraft>): void {
    this.valueChange.emit({ ...this.value(), ...change });
  }

  protected toggle(key: ChecklistItemKey): void {
    const items = { ...this.value().items };
    if (items[key]) {
      delete items[key];
    } else {
      items[key] = true;
    }
    this.patch({ items });
  }

  protected markAll(): void {
    this.patch({ items: allArrivedItems() });
  }

  protected clear(): void {
    this.patch({ items: {}, keyCopies: '' });
  }
}
