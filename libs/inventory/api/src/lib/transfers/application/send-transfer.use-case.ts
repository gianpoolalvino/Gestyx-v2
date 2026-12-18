import { Inject, Injectable } from '@nestjs/common';
import type { VehicleTransfer } from '@gestyx/contracts-inventory';
import { checkTransfer, cleanText } from '../domain/transfer-rules';
import { TransferError } from './transfer-error';
import { TransferRepository } from './transfer.repository';

export interface SendTransferInput {
    vehicleId: string;
    toLocationId: string;
    toBoxId?: string | null;
    carrier?: string | null;
    driver?: string | null;
    truckPlate?: string | null;
    notes?: string | null;
    /** Quién envía (correo del login con Google). Opcional mientras no exista el login. */
    sentByEmail?: string | null;
}

/**
 * Envía un vehículo a otra ubicación de su bodega. El vehículo queda ya en la ubicación destino (y en el box elegido, si lo hay)
 * y el traslado queda «en tránsito» hasta que el destino lo confirme. Si el vehículo tenía otro traslado sin confirmar, ese pasa a
 * `superseded`. Todo en UNA transacción y con el vehículo bloqueado: dos personas no pueden trasladarlo a la vez.
 */
@Injectable()
export class SendTransferUseCase {
    constructor(@Inject(TransferRepository) private readonly repository: TransferRepository) {}

    async execute(input: SendTransferInput): Promise<VehicleTransfer> {
        const transferId = await this.repository.transaction(async (uow) => {
            const vehicle = await uow.lockVehicle(input.vehicleId);
            if (!vehicle) {
                throw new TransferError('vehicle_not_found');
            }
            const toLocation = await uow.findLocation(input.toLocationId);
            if (!toLocation) {
                throw new TransferError('location_not_found');
            }
            const toBoxId = input.toBoxId ?? null;
            const toBox = toBoxId ? await uow.findBox(toBoxId) : null;
            if (toBoxId && !toBox) {
                throw new TransferError('box_not_found');
            }

            const rejection = checkTransfer({
                vehicle: { warehouseId: vehicle.warehouseId, locationId: vehicle.locationId, hasOpenReception: await uow.hasOpenReception(vehicle.id) },
                toLocation,
                toBox,
            });
            if (rejection) {
                throw new TransferError(rejection);
            }

            // checkTransfer ya garantizó que el vehículo tiene ubicación de origen.
            const fromLocationId = vehicle.locationId as string;
            const fromBoxId = vehicle.boxId; // se guarda antes de mover el vehículo
            const sentAt = new Date();
            await uow.supersedePending(vehicle.id);
            const id = await uow.createTransfer({
                vehicleId: vehicle.id,
                fromLocationId,
                fromBoxId,
                toLocationId: toLocation.id,
                toBoxId: toBox?.id ?? null,
                sentAt,
                sentByEmail: input.sentByEmail ?? null,
                carrier: cleanText(input.carrier),
                driver: cleanText(input.driver),
                truckPlate: cleanText(input.truckPlate)?.toUpperCase() ?? null,
                notes: cleanText(input.notes),
            });
            await uow.moveVehicle(vehicle.id, toLocation.id, toBox?.id ?? null);
            await uow.recordVehicleEvent({
                vehicleId: vehicle.id,
                type: 'transfer_sent',
                occurredAt: sentAt,
                actorEmail: input.sentByEmail ?? null,
                fromLocationId,
                toLocationId: toLocation.id,
                fromBoxId,
                toBoxId: toBox?.id ?? null,
                transferId: id,
                notes: cleanText(input.notes),
            });
            return id;
        });
        const transfer = await this.repository.findOne(transferId);
        if (!transfer) {
            throw new TransferError('transfer_not_found'); // no pasa: se acaba de crear dentro de la transacción
        }
        return transfer;
    }
}
