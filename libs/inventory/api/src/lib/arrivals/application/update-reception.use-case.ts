import { Inject, Injectable } from '@nestjs/common';
import type { ReceptionDetail } from '@gestyx/contracts-inventory';
import { RawChecklist, normalizeChecklist } from '../domain/reception-checklist';
import { ReceptionPatch, editNote, planReceptionEdit } from '../domain/reception-edit';
import { ReceptionError } from './reception-error';
import { ReceptionBatchRepository } from './reception-batch.repository';

export interface UpdateReceptionInput {
    receptionId: string;
    /** `undefined` = no se toca; `null` = se borra. */
    mileage?: number | null;
    notes?: string | null;
    checklist?: RawChecklist;
    /** Quién corrige (correo del login con Google). Opcional mientras no exista el login. */
    editedByEmail?: string | null;
}

/**
 * Corrige los datos de una recepción ya registrada (kilometraje, observaciones, checklist), también después de cerrar la
 * tanda. Solo escribe lo que de verdad cambia y, si algo cambió, deja una línea en el diario del vehículo con qué se corrigió.
 * Todo en una transacción y con la recepción bloqueada.
 */
@Injectable()
export class UpdateReceptionUseCase {
    constructor(@Inject(ReceptionBatchRepository) private readonly repository: ReceptionBatchRepository) {}

    async execute(input: UpdateReceptionInput): Promise<ReceptionDetail> {
        const patch: ReceptionPatch = {};
        if (input.mileage !== undefined) {
            patch.mileage = input.mileage;
        }
        if (input.notes !== undefined) {
            patch.notes = input.notes;
        }
        if (input.checklist !== undefined) {
            const checklist = normalizeChecklist(input.checklist);
            if (checklist === 'invalid') {
                throw new ReceptionError('invalid_checklist');
            }
            patch.checklist = checklist;
        }
        if (Object.keys(patch).length === 0) {
            throw new ReceptionError('nothing_to_update');
        }

        await this.repository.transaction(async (uow) => {
            const current = await uow.lockReceptionForEdit(input.receptionId);
            if (!current) {
                throw new ReceptionError('reception_not_found');
            }
            const { changes, changedFields } = planReceptionEdit(current, patch);
            if (changedFields.length === 0) {
                return; // nada cambia de verdad: no se escribe ni queda rastro
            }
            await uow.updateReception(current.id, changes);
            // El vehículo se corrige junto con su recepción solo si todavía tiene el kilometraje con que se recibió.
            if (changes.mileage !== undefined && current.vehicleMileage === current.mileage) {
                await uow.updateVehicleMileage(current.vehicleId, changes.mileage);
            }
            await uow.recordVehicleEvent({
                vehicleId: current.vehicleId,
                type: 'reception_edited',
                occurredAt: new Date(),
                actorEmail: input.editedByEmail ?? null,
                notes: editNote(changedFields),
            });
        });

        const detail = await this.repository.findDetail(input.receptionId);
        if (!detail) {
            throw new ReceptionError('reception_not_found'); // no pasa: se acaba de bloquear dentro de la transacción
        }
        return detail;
    }
}
