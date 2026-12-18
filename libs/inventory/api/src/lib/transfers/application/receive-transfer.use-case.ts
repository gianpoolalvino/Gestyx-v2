import { Inject, Injectable } from '@nestjs/common';
import type { VehicleTransfer } from '@gestyx/contracts-inventory';
import { cleanText } from '../domain/transfer-rules';
import { TransferError } from './transfer-error';
import { TransferRepository } from './transfer.repository';

export interface ReceiveTransferInput {
    transferId: string;
    notes?: string | null;
    /** Quién confirma (correo del login con Google). Opcional mientras no exista el login. */
    receivedByEmail?: string | null;
}

/** El destino confirma que el vehículo llegó. Solo se puede si el traslado sigue pendiente (en tránsito). */
@Injectable()
export class ReceiveTransferUseCase {
    constructor(@Inject(TransferRepository) private readonly repository: TransferRepository) {}

    async execute(input: ReceiveTransferInput): Promise<VehicleTransfer> {
        await this.repository.transaction(async (uow) => {
            const transfer = await uow.lockTransfer(input.transferId);
            if (!transfer) {
                throw new TransferError('transfer_not_found');
            }
            if (transfer.status !== 'in_transit') {
                throw new TransferError('transfer_not_pending');
            }
            const receivedAt = new Date();
            const notes = cleanText(input.notes);
            await uow.markReceived(transfer.id, receivedAt, input.receivedByEmail ?? null, notes);
            await uow.recordVehicleEvent({
                vehicleId: transfer.vehicleId,
                type: 'transfer_received',
                occurredAt: receivedAt,
                actorEmail: input.receivedByEmail ?? null,
                toLocationId: transfer.toLocationId,
                toBoxId: transfer.toBoxId,
                transferId: transfer.id,
                notes,
            });
        });
        const transfer = await this.repository.findOne(input.transferId);
        if (!transfer) {
            throw new TransferError('transfer_not_found'); // no pasa: se acaba de bloquear dentro de la transacción
        }
        return transfer;
    }
}
