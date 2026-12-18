/** Largo habitual de un VIN. Un VIN de otro largo no se rechaza: queda en revisión. */
export const VIN_LENGTH = 17;

/** Forma canónica de un VIN: mayúsculas y sin espacios. Es la clave con la que se reconoce un vehículo en el buzón. */
export function normalizeVin(raw: string): string {
    return raw.replace(/\s+/g, '').toUpperCase();
}

export function hasValidVinLength(vin: string): boolean {
    return vin.length === VIN_LENGTH;
}
