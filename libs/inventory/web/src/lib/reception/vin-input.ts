/** Mínimo de caracteres para buscar: basta con los últimos 6 del VIN. */
export const MIN_SEARCH_LENGTH = 6;
/** Largo de un VIN válido. */
export const VIN_LENGTH = 17;
/** Cuántos caracteres del final se resaltan en pantalla (los que mira la gente de bodega). */
const TAIL_LENGTH = 6;

/** Un código escrito o escaneado, sin espacios y en mayúsculas. Sirve para el VIN y para el número de guía. */
export function cleanCode(raw: string): string {
  return raw.replace(/\s+/g, '').toUpperCase();
}

/** Lo que se escanea o se escribe como VIN (el QR trae solo el VIN en texto). */
export function cleanVinText(raw: string): string {
  return cleanCode(raw);
}

export function canSearchVin(raw: string): boolean {
  return cleanVinText(raw).length >= MIN_SEARCH_LENGTH;
}

/** Parte un VIN en el principio y los últimos 6, para mostrar el final en negrita. */
export function splitVin(vin: string): { head: string; tail: string } {
  const cut = Math.max(vin.length - TAIL_LENGTH, 0);
  return { head: vin.slice(0, cut), tail: vin.slice(cut) };
}
