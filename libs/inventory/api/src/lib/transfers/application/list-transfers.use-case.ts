import { Inject, Injectable } from '@nestjs/common';
import type { VehicleTransfer } from '@gestyx/contracts-inventory';
import { TransferError } from './transfer-error';
import { TransferFilter, TransferRepository } from './transfer.repository';

@Injectable()
export class ListTransfersUseCase {
    constructor(@Inject(TransferRepository) private readonly repository: TransferRepository) {}

    list(filter: TransferFilter): Promise<VehicleTransfer[]> {
        return this.repository.list(filter);
    }

    async detail(id: string): Promise<VehicleTransfer> {
        const transfer = await this.repository.findOne(id);
        if (!transfer) {
            throw new TransferError('transfer_not_found');
        }
        return transfer;
    }
}
