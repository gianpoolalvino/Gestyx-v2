/** Cómo se muestra (y cómo se filtra) el valor de una columna. */
export type DataTableColumnType = 'text' | 'numeric' | 'date' | 'boolean' | 'tag';

export type DataTableSeverity = 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast';

/** Una opción de una columna tipo `tag`: el valor que viene en los datos y cómo se ve. */
export interface DataTableTagOption {
  label: string;
  value: unknown;
  severity?: DataTableSeverity;
}

/** Descripción de una columna. La tabla no sabe de qué son los datos: solo lee esto. */
export interface DataTableColumn {
  /** Campo del dato a mostrar. Acepta rutas con punto: `brand.name`. */
  field: string;
  /** Título de la columna. */
  header: string;
  /** Por defecto `text`. */
  type?: DataTableColumnType;
  /** Ancho mínimo (CSS). Por defecto `10rem`. */
  minWidth?: string;
  /** `false` quita el filtro de esa columna. Por defecto tiene. */
  filter?: boolean;
  /** Solo para `tag`: valores posibles, con su texto y color. */
  options?: DataTableTagOption[];
  /** Letra de ancho fijo (útil para VIN, códigos, placas). */
  mono?: boolean;
}
