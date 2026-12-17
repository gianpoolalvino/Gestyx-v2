import { Directive, TemplateRef, inject, input } from '@angular/core';

/**
 * Para dibujar la celda de una columna a tu manera:
 *
 *   <gx-data-table ...>
 *     <ng-template gxCell="vin" let-row let-value="value"> ... </ng-template>
 *   </gx-data-table>
 *
 * `row` es la fila completa y `value` el valor del campo.
 */
@Directive({ selector: 'ng-template[gxCell]' })
export class DataTableCell {
  /** `field` de la columna que dibuja. */
  readonly field = input.required<string>({ alias: 'gxCell' });
  readonly template = inject<TemplateRef<unknown>>(TemplateRef);
}
