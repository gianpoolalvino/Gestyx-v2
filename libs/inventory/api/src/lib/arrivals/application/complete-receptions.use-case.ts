import { Inject, Injectable } from '@nestjs/common';
import { compareVins } from '@gestyx/contracts-inventory';
import type { CompleteReceptionsResult } from '@gestyx/contracts-inventory';
import { normalizeDeliveryNoteNumber } from '../../delivery-notes/delivery-note-number';
import { checkCompletion } from '../domain/reception-completion';
import { ReceptionError } from './reception-error';
import { ReceptionBatchRepository } from './reception-batch.repository';

export interface CompleteReceptionsInput {
    receptionIds: string[];
    /** Número de la guía con la que llegaron. Opcional: sin número, la tanda se cierra sin guía. */
    deliveryNoteNumber?: string | null;
    /**
     * Los VIN que trae la guía, si se adjuntó una. Deben ser exactamente los de las recepciones que se cierran: si la
     * guía trae uno de más o de menos, no se cierra. Sin este dato no se compara nada.
     */
    guideVins?: string[] | null;
    /** Quién cierra (correo). Opcional mientras no exista el login. */
    actorEmail?: string | null;
}

/**
 * Cierra una tanda de recepciones: las vincula a una guía (opcional) y las marca como cerradas, con lo que sus
 * vehículos dejan de estar ocultos. Todo en una transacción y con las recepciones bloqueadas, así dos personas no
 * pueden cerrar la misma tanda a la vez.
 */
@Injectable()
export class CompleteReceptionsUseCase {
    constructor(@Inject(ReceptionBatchRepository) private readonly repository: ReceptionBatchRepository) {}

    execute(input: CompleteReceptionsInput): Promise<CompleteReceptionsResult> {
        const ids = [...new Set(input.receptionIds)];
        const number = normalizeDeliveryNoteNumber(input.deliveryNoteNumber);
        return this.repository.transaction(async (uow) => {
            const found = await uow.lockReceptions(ids);
            const rejection = checkCompletion(ids, found);
            if (rejection) {
                throw new ReceptionError(rejection);
            }
            if (input.guideVins && !compareVins(found.map((reception) => reception.vin), input.guideVins).ok) {
                throw new ReceptionError('guide_vins_mismatch');
            }
            const deliveryNoteId = number ? await uow.findOrCreateDeliveryNote(number, input.actorEmail ?? null) : null;
            await uow.completeReceptions(ids, deliveryNoteId, new Date());
            return { deliveryNoteId, receptionIds: ids };
        });
    }
}
