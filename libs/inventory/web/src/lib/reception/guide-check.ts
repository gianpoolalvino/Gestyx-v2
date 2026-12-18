import { canonicalVin } from '@gestyx/contracts-inventory';

/**
 * Saca los VIN del texto que leyó el OCR de la guía. Un VIN candidato es una palabra de 16 a 18 letras y números que
 * trae letras y dígitos (así no se confunde con una palabra larga ni con un número de guía). Se devuelven ya
 * corregidos de las confusiones típicas (O→0, I→1) y sin repetir, en el orden en que aparecen.
 */
export function extractVins(text: string): string[] {
  const found: string[] = [];
  for (const token of text.toUpperCase().match(/[A-Z0-9]{16,18}/g) ?? []) {
    const letters = token.replace(/[^A-Z]/g, '').length;
    const digits = token.replace(/[^0-9]/g, '').length;
    const vin = canonicalVin(token);
    if (letters >= 3 && digits >= 3 && !found.includes(vin)) {
      found.push(vin);
    }
  }
  return found;
}

/** Cuántos caracteres hay que cambiar, agregar o quitar para pasar de `a` a `b`. */
export function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
}

/** Un VIN leído de la guía que se parece a uno de la tanda que no apareció: probablemente es una mala lectura. */
export interface VinSuggestion {
  /** Como se leyó de la guía. */
  read: string;
  /** El VIN de la tanda al que se parece. */
  expected: string;
}

/** Máximo de caracteres distintos para proponer la corrección (el OCR suele fallar en uno o dos). */
export const MAX_SUGGESTION_DISTANCE = 2;

/**
 * Para cada VIN de la guía que no está en la tanda (`extra`), el VIN de la tanda que falta en la guía (`missing`) al que
 * más se parece, si se parece lo suficiente. Cada VIN de la tanda se propone una sola vez.
 */
export function suggestFixes(extra: readonly string[], missing: readonly string[]): VinSuggestion[] {
  const taken = new Set<string>();
  const suggestions: VinSuggestion[] = [];
  for (const read of extra) {
    let best: { vin: string; distance: number } | null = null;
    for (const expected of missing) {
      if (taken.has(expected)) {
        continue;
      }
      const distance = editDistance(canonicalVin(read), canonicalVin(expected));
      if (distance <= MAX_SUGGESTION_DISTANCE && (!best || distance < best.distance)) {
        best = { vin: expected, distance };
      }
    }
    if (best) {
      taken.add(best.vin);
      suggestions.push({ read, expected: best.vin });
    }
  }
  return suggestions;
}
