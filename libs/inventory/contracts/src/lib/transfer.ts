// Traslado de un vehículo entre ubicaciones de la MISMA bodega. En dos pasos: se envía (el vehículo ya queda en la ubicación
// destino) y el destino confirma la recepción. Si el vehículo se vuelve a trasladar antes de confirmarse, el anterior queda `superseded`.
export type TransferStatus = 'in_transit' | 'received' | 'superseded';

export interface VehicleTransfer {
    id: string;
    vehicleId: string;
    vin: string;
    brand: string | null;
    model: string | null;
    color: string | null;
    status: TransferStatus;
    fromLocationId: string;
    fromLocationName: string;
    fromBoxName: string | null;
    toLocationId: string;
    toLocationName: string;
    toBoxName: string | null;
    sentAt: string;
    /** Quién lo envió (correo del login con Google); null mientras no exista el login. */
    sentByEmail: string | null;
    receivedAt: string | null;
    receivedByEmail: string | null;
    carrier: string | null;
    driver: string | null;
    truckPlate: string | null;
    notes: string | null;
    receiveNotes: string | null;
}
