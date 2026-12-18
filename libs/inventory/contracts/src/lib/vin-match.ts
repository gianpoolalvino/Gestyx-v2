// Comparar los VIN que trae una guía de remisión con los de la tanda recibida. Lo usan igual el navegador y la API.

/**
 * El VIN en su forma comparable: mayúsculas, sin espacios ni signos, y con las confusiones típicas de la lectura
 * óptica resueltas. Un VIN real nunca lleva I, O ni Q, así que `O`/`Q` se leen como `0` e `I` como `1`.
 */
export function canonicalVin(vin: string): string {
    return vin
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .replace(/[OQ]/g, '0')
        .replace(/I/g, '1');
}

export interface VinComparison {
    /** VIN de la tanda que sí figuran en la guía (tal como están en la tanda). */
    matched: string[];
    /** VIN de la tanda que la guía no trae. */
    missing: string[];
    /** VIN de la guía que no están en la tanda (tal como se leyeron). */
    extra: string[];
    /** Son exactamente los mismos: ni falta ni sobra ninguno. */
    ok: boolean;
}

/** Compara la tanda con la guía. Los repetidos cuentan una vez. */
export function compareVins(batchVins: readonly string[], guideVins: readonly string[]): VinComparison {
    const guide = new Map<string, string>();
    for (const vin of guideVins) {
        const key = canonicalVin(vin);
        if (key && !guide.has(key)) {
            guide.set(key, vin);
        }
    }
    const batch = new Map<string, string>();
    for (const vin of batchVins) {
        const key = canonicalVin(vin);
        if (key && !batch.has(key)) {
            batch.set(key, vin);
        }
    }
    const matched = [...batch].filter(([key]) => guide.has(key)).map(([, vin]) => vin);
    const missing = [...batch].filter(([key]) => !guide.has(key)).map(([, vin]) => vin);
    const extra = [...guide].filter(([key]) => !batch.has(key)).map(([, vin]) => vin);
    return { matched, missing, extra, ok: missing.length === 0 && extra.length === 0 && batch.size > 0 };
}
