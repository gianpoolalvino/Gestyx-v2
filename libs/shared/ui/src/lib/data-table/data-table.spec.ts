import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DataTable } from './data-table';
import { DataTableCell } from './data-table-cell';
import type { DataTableColumn } from './data-table-column';

interface Row {
  id: string;
  name: string;
  status: string;
  active: boolean;
  amount: number;
}

@Component({
  imports: [DataTable, DataTableCell],
  template: `
    <gx-data-table [value]="rows" [columns]="columns">
      <ng-template gxCell="name" let-row let-value="value"><b class="custom">{{ value }}!</b></ng-template>
    </gx-data-table>
  `,
})
class Host {
  rows: Row[] = [
    { id: '1', name: 'Alfa', status: 'on', active: true, amount: 1200 },
    { id: '2', name: 'Beta', status: 'off', active: false, amount: 5 },
  ];
  columns: DataTableColumn[] = [
    { field: 'name', header: 'Nombre' },
    {
      field: 'status',
      header: 'Estado',
      type: 'tag',
      options: [
        { label: 'Encendido', value: 'on', severity: 'success' },
        { label: 'Apagado', value: 'off', severity: 'danger' },
      ],
    },
    { field: 'active', header: 'Activo', type: 'boolean' },
    { field: 'amount', header: 'Monto', type: 'numeric' },
  ];
}

describe('DataTable', () => {
  let fixture: ComponentFixture<Host>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  it('muestra los títulos y los datos de cada fila', () => {
    expect(text()).toContain('Nombre');
    expect(text()).toContain('Encendido');
    expect(text()).toContain('Apagado');
    expect(text()).toContain('1,200');
  });

  it('usa la plantilla propia de una columna', () => {
    const custom = (fixture.nativeElement as HTMLElement).querySelectorAll('.custom');
    expect(custom.length).toBe(2);
    expect(custom[0].textContent).toBe('Alfa!');
  });

  it('muestra el selector de filas por página', () => {
    expect((fixture.nativeElement as HTMLElement).querySelector('p-select.p-paginator-rpp-dropdown, .p-paginator-rpp-dropdown')).not.toBeNull();
  });

  it('el buscador filtra las filas', async () => {
    const input = (fixture.nativeElement as HTMLElement).querySelector('input[placeholder="Buscar..."]') as HTMLInputElement;
    input.value = 'Beta';
    input.dispatchEvent(new Event('input'));
    // La tabla espera 300 ms tras la última tecla antes de filtrar.
    await new Promise((resolve) => setTimeout(resolve, 350));
    fixture.detectChanges();
    expect(text()).toContain('Beta');
    expect(text()).not.toContain('Alfa');
  });
});
