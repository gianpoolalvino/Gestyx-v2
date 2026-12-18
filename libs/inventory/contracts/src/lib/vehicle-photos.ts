// Fotos que se piden del vehículo al recibirlo. La lista puede cambiar según el país; por ahora es una sola.

export const VEHICLE_PHOTO_SLOTS = [
    { key: 'front', label: 'Delantera' },
    { key: 'rear', label: 'Posterior' },
    { key: 'left', label: 'Lateral izquierdo' },
    { key: 'right', label: 'Lateral derecho' },
] as const;

export type VehiclePhotoKey = (typeof VEHICLE_PHOTO_SLOTS)[number]['key'];
