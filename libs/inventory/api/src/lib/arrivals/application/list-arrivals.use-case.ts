import { Inject, Injectable } from '@nestjs/common';
import type { Arrival } from '@gestyx/contracts-inventory';
import { ArrivalFilter, ArrivalRepository } from './arrival.repository';

/** Lista los vehículos del buzón de entrada según su estado (las bandejas «pendientes» y «en revisión»). */
@Injectable()
export class ListArrivalsUseCase {
    constructor(@Inject(ArrivalRepository) private readonly arrivals: ArrivalRepository) {}

    execute(filter: ArrivalFilter): Promise<Arrival[]> {
        return this.arrivals.list(filter);
    }
}
