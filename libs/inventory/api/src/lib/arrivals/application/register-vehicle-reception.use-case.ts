import { Inject, Injectable } from '@nestjs/common';
import type { VehicleReception } from '@gestyx/contracts-inventory';
import { normalizeDeliveryNoteNumber } from '../../delivery-notes/delivery-note-number';
import { normalizeChecklist, RawChecklist } from '../domain/reception-checklist';
import { checkReception } from '../domain/reception-rules';
import { ReceptionError } from './reception-error';
import { ReceptionRepository } from './reception.repository';

export interface RegisterReceptionInput {
    arrivalId: string;
    locationId: string;
    boxId?: string | null;
    /** Kilometraje al recibirlo; si no se indica, se queda el que dijo el DMS. */
    mileage?: number | null;
    notes?: string | null;
    /** Checklist de ingreso (opcional). Se valida contra la lista fija. */
    checklist?: RawChecklist;
    /** Número de la guía con la que llegó. Opcional; se normaliza y, si ya existe, se reutiliza. */
    deliveryNoteNumber?: string | null;
    /** Quién recibe (correo del login con Google). Opcional mientras no exista el login. */
    receivedByEmail?: string | null;
}

/**
 * Recibe un vehículo del buzón: comprueba las reglas, crea el vehículo y la recepción, y marca el arrival como
 * registrado. Todo en UNA transacción y con el arrival bloqueado, así dos personas no pueden recibir el mismo VIN.
 */
@Injectable()
export class RegisterVehicleReceptionUseCase {
    constructor(@Inject(ReceptionRepository) private readonly repository: ReceptionRepository) {}

    async execute(input: RegisterReceptionInput): Promise<VehicleReception> {
        const deliveryNoteNumber = normalizeDeliveryNoteNumber(input.deliveryNoteNumber);
        const checklist = normalizeChecklist(input.checklist);
        if (checklist === 'invalid') {
            throw new ReceptionError('invalid_checklist');
        }
        // Mantener esta transacción corta: sin llamadas al DMS ni a otros servicios mientras el arrival está bloqueado.
        return this.repository.transaction(async (uow) => {
            const arrival = await uow.lockArrival(input.arrivalId);
            if (!arrival) {
                throw new ReceptionError('arrival_not_found');
            }
            const location = await uow.findLocation(input.locationId);
            if (!location) {
                throw new ReceptionError('location_not_found');
            }
            const boxId = input.boxId ?? null;
            const box = boxId ? await uow.findBox(boxId) : null;
            if (boxId && !box) {
                throw new ReceptionError('box_not_found');
            }
            const dmsWarehouse = arrival.warehouseDmsId?.trim();
            const warehouseId = dmsWarehouse ? await uow.findWarehouseIdByDmsId(dmsWarehouse) : null;

            const rejection = checkReception({
                arrival: { status: arrival.status, brandCode: arrival.brandCode, warehouseDmsId: arrival.warehouseDmsId },
                warehouseId,
                location,
                box,
            });
            if (rejection) {
                throw new ReceptionError(rejection);
            }
            if (await uow.vehicleExists(arrival.vin)) {
                throw new ReceptionError('vehicle_already_exists');
            }

            // checkReception ya garantizó que hay código de marca y que Gestyx tiene la bodega.
            const vehicleId = await uow.createVehicle({
                vin: arrival.vin,
                engineNumber: arrival.engineNumber,
                plate: arrival.plate,
                brandCode: arrival.brandCode as string,
                brand: arrival.brand,
                modelCode: arrival.modelCode,
                model: arrival.model,
                modelYear: arrival.modelYear,
                mileage: input.mileage ?? arrival.mileage,
                colorCode: arrival.colorCode,
                color: arrival.color,
                warehouseId: warehouseId as string,
                locationId: location.id,
                boxId: box?.id ?? null,
                syncedAt: arrival.lastSeenAt,
            });
            const deliveryNoteId = deliveryNoteNumber ? await uow.findOrCreateDeliveryNote(deliveryNoteNumber, input.receivedByEmail ?? null) : null;
            // Una sola hora para la recepción y su evento: así coinciden exactamente.
            const receivedAt = new Date();
            const reception = await uow.createReception({
                arrivalId: arrival.id,
                vehicleId,
                locationId: location.id,
                boxId: box?.id ?? null,
                mileage: input.mileage ?? arrival.mileage,
                receivedByEmail: input.receivedByEmail ?? null,
                receivedAt,
                notes: input.notes?.trim() || null,
                checklist,
                deliveryNoteId,
            });
            // Empieza la trazabilidad del vehículo: su primer evento es la recepción.
            await uow.recordVehicleEvent({
                vehicleId,
                type: 'received',
                occurredAt: receivedAt,
                actorEmail: reception.receivedByEmail,
                toLocationId: reception.locationId,
                toBoxId: reception.boxId,
                receptionId: reception.id,
                notes: reception.notes,
            });
            await uow.markArrivalRegistered(arrival.id, vehicleId);
            return reception;
        });
    }
}
