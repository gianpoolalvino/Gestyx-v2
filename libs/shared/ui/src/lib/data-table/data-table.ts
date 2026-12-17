import { DatePipe, DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { Component, TemplateRef, computed, contentChildren, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { Table, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { DataTableCell } from './data-table-cell';
import type { DataTableColumn, DataTableTagOption } from './data-table-column';

/**
 * Tabla general de Gestyx: buscador, filtros por columna, paginación y «Limpiar».
 * No conoce vehículos ni bodegas: recibe los datos y la descripción de las columnas.
 *
 *   <gx-data-table [value]="vehicles()" [columns]="columns" [loading]="loading()" />
 */
@Component({
  selector: 'gx-data-table',
  imports: [
    TableModule,
    ButtonModule,
    IconFieldModule,
    InputIconModule,
    InputTextModule,
    SelectModule,
    TagModule,
    FormsModule,
    NgTemplateOutlet,
    DatePipe,
    DecimalPipe,
  ],
  templateUrl: './data-table.html',
})
export class DataTable<T extends object> {
  readonly value = input.required<readonly T[]>();
  readonly columns = input.required<readonly DataTableColumn[]>();
  readonly loading = input(false);
  /** Campo único de cada fila (para que la tabla distinga una de otra). */
  readonly dataKey = input('id');
  readonly pageSize = input(10);
  /** Opciones del selector «filas por página» (abajo a la derecha). */
  readonly pageSizeOptions = input<number[]>([5, 10, 25, 50, 100]);
  readonly emptyMessage = input('No se encontraron registros.');

  private readonly cells = contentChildren(DataTableCell);
  protected readonly search = signal('');

  private readonly templates = computed(
    () => new Map<string, TemplateRef<unknown>>(this.cells().map((cell) => [cell.field(), cell.template])),
  );

  /** Campos donde busca el buscador global (fechas y sí/no no tienen sentido ahí). */
  protected readonly searchFields = computed(() =>
    this.columns()
      .filter((column) => column.type !== 'date' && column.type !== 'boolean')
      .map((column) => column.field),
  );

  /** Los filtros de fecha comparan fechas reales; la API manda texto, así que se convierte. */
  protected readonly rows = computed<object[]>(() => {
    const dateFields = this.columns()
      .filter((column) => column.type === 'date')
      .map((column) => column.field);
    if (dateFields.length === 0) {
      return [...this.value()];
    }
    return this.value().map((row) => {
      const copy = { ...row } as Record<string, unknown>;
      for (const field of dateFields) {
        const raw = copy[field];
        copy[field] = typeof raw === 'string' || typeof raw === 'number' ? new Date(raw) : raw;
      }
      return copy;
    });
  });

  protected template(field: string): TemplateRef<unknown> | undefined {
    return this.templates().get(field);
  }

  protected valueOf(row: object, field: string): unknown {
    return field.split('.').reduce<unknown>((current, key) => (current as Record<string, unknown> | null | undefined)?.[key], row);
  }

  protected numberOf(row: object, field: string): number | null {
    const value = this.valueOf(row, field);
    return typeof value === 'number' ? value : null;
  }

  protected dateOf(row: object, field: string): Date | null {
    const value = this.valueOf(row, field);
    return value instanceof Date ? value : null;
  }

  protected tagOf(column: DataTableColumn, value: unknown): DataTableTagOption | undefined {
    return column.options?.find((option) => option.value === value);
  }

  protected clear(table: Table): void {
    table.clear();
    this.search.set('');
  }

  protected onSearch(table: Table, text: string): void {
    this.search.set(text);
    table.filterGlobal(text, 'contains');
  }
}
