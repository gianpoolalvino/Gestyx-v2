import { Inject, Injectable, Logger } from '@nestjs/common';
import { SyncLockService, SyncRunService, SyncTrigger } from '@gestyx/api-dms';
import type { ArrivalSyncResult } from '@gestyx/contracts-inventory';
import { ArrivalData } from '../domain/arrival-data';
import { ArrivalChange, planArrival } from '../domain/arrival-plan';
import { normalizeVin } from '../domain/vin';
import { ArrivalRepository } from './arrival.repository';
import { VehicleSource } from './vehicle-source';

/** Nombre con el que esta sincronización queda anotada en `sync_runs`. */
const RESOURCE = 'vehicle-arrivals';

/**
 * Copia al buzón (`dms_vehicle_arrivals`) los vehículos que muestra el DMS.
 * Las reglas de qué hacer con cada uno están en el dominio (`planArrival`); aquí solo se coordina el flujo.
 */
@Injectable()
export class SyncArrivalsUseCase {
    private readonly logger = new Logger(SyncArrivalsUseCase.name);

    constructor(
        @Inject(VehicleSource) private readonly source: VehicleSource,
        @Inject(ArrivalRepository) private readonly arrivals: ArrivalRepository,
        private readonly syncRuns: SyncRunService,
        private readonly lock: SyncLockService,
    ) {}

    /** Sincroniza el buzón y deja constancia en `sync_runs`. Si falla, anota el error y lo vuelve a lanzar. */
    async sync(triggeredBy: SyncTrigger): Promise<ArrivalSyncResult> {
        // Si ya hay otra sincronización de este recurso, lanza SyncAlreadyRunningError sin anotar nada.
        return this.lock.runExclusive(RESOURCE, async () => {
            const run = await this.syncRuns.start(RESOURCE, triggeredBy);
            try {
                const result = await this.copyToInbox();
                await this.syncRuns.succeed(run, result);
                return result;
            } catch (error) {
                await this.syncRuns.fail(run, error);
                throw error;
            }
        });
    }

    private async copyToInbox(): Promise<ArrivalSyncResult> {
        // Si un VIN viene repetido en el DMS (aunque cambie en mayúsculas o espacios), gana la última fila.
        const incoming = new Map<string, ArrivalData>();
        for (const vehicle of await this.source.fetchVehicles()) {
            const vin = normalizeVin(vehicle.vin);
            if (vin !== '') {
                incoming.set(vin, vehicle);
            }
        }

        // La vista del DMS muestra solo el mes en curso: que un vehículo deje de aparecer NO significa que haya
        // salido. Por eso aquí nunca se borra ni se descarta nada: solo se crea, se actualiza o se anota que se vio.
        if (incoming.size === 0) {
            this.logger.warn('El DMS no devolvió vehículos (¿la vista está vacía o cambió?). No se modificó nada.');
            return { total: 0, created: 0, updated: 0 };
        }

        const existing = await this.arrivals.findByVins([...incoming.keys()]);
        const changes: ArrivalChange[] = [...incoming].map(([vin, data]) => planArrival(data, existing.get(vin) ?? null));
        await this.arrivals.save(changes, new Date());

        const created = changes.filter((c) => c.kind === 'create');
        const needsReview = created.filter((c) => c.status === 'needs_review').length;
        if (needsReview > 0) {
            this.logger.warn(`${needsReview} vehículos nuevos quedaron en revisión (VIN con largo distinto a 17).`);
        }
        return {
            total: incoming.size,
            created: created.length,
            updated: changes.filter((c) => c.kind === 'update').length,
        };
    }
}
