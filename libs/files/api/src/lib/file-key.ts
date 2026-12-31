export interface FileKeyInput {
    prefix: string;
    /** Carpetas dentro del prefijo, p. ej. ['ingresosvin', 'ABC123']. */
    folder: readonly string[];
    id: string;
    at: Date;
    /** Zona horaria de la fecha que va en el nombre. */
    timeZone: string;
    suffix?: string | number;
    extension: 'webp' | 'pdf';
}

/** `yyyyMMdd-HHmmss` en la hora local de la zona indicada. */
function stamp(at: Date, timeZone: string): string {
    // 'sv-SE' escribe la fecha como «2026-12-31 10:04:05».
    const local = new Intl.DateTimeFormat('sv-SE', { timeZone, dateStyle: 'short', timeStyle: 'medium' }).format(at);
    return local.replace(/[-:]/g, '').replace(' ', '-');
}

// Solo letras, números, guion y guion bajo: ninguna parte puede salirse de su carpeta.
const clean = (part: string) => part.replace(/[^A-Za-z0-9_-]/g, '');

/** Ruta de un archivo: `{prefijo}/{carpetas}/{uuid}-{fecha-hora}[-sufijo].{ext}`. */
export function buildFileKey(input: FileKeyInput): string {
    const prefix = input.prefix.split('/').filter((part) => /^[A-Za-z0-9_-]+$/.test(part));
    const folder = input.folder.map(clean);
    if (folder.some((part) => !part)) {
        throw new Error('Una carpeta de la ruta quedó sin caracteres válidos');
    }
    const suffix = input.suffix === undefined ? '' : `-${clean(String(input.suffix))}`;
    return [...prefix, ...folder, `${input.id}-${stamp(input.at, input.timeZone)}${suffix}.${input.extension}`].join('/');
}
