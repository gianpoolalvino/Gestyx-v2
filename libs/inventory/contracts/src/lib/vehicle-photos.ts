// Fotos que se piden del vehículo al recibirlo. La lista puede cambiar según el país; por ahora es una sola.

export const VEHICLE_PHOTO_SLOTS = [
    { key: 'front', label: 'Delantera' },
    { key: 'rear', label: 'Posterior' },
    { key: 'left', label: 'Lateral izquierdo' },
    { key: 'right', label: 'Lateral derecho' },
] as const;

export type VehiclePhotoKey = (typeof VEHICLE_PHOTO_SLOTS)[number]['key'];

/** Cuántas fotos admite un ingreso; lo usan la web y la API. */
export const MAX_RECEPTION_PHOTOS = 20;

/** Una foto guardada. El archivo se pide a `/receptions/:id/photos/:photoId`. */
export interface ReceptionPhoto {
    id: string;
    /** null = foto de detalle. */
    slot: VehiclePhotoKey | null;
    position: number;
    createdAt: string;
}
