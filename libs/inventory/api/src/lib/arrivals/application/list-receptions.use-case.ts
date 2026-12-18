import { Inject, Injectable } from '@nestjs/common';
import type { ReceptionDetail, ReceptionListItem, ReceptionSummary } from '@gestyx/contracts-inventory';
import { ReceptionBatchRepository, ReceptionFilter } from './reception-batch.repository';

/** Consulta recepciones: la lista (con filtros) y las cifras de las tarjetas. */
@Injectable()
export class ListReceptionsUseCase {
    constructor(@Inject(ReceptionBatchRepository) private readonly repository: ReceptionBatchRepository) {}

    execute(filter: ReceptionFilter): Promise<ReceptionListItem[]> {
        return this.repository.list(filter);
    }

    detail(id: string): Promise<ReceptionDetail | null> {
        return this.repository.findDetail(id);
    }

    summary(since: Date): Promise<ReceptionSummary> {
        return this.repository.summary(since);
    }
}
