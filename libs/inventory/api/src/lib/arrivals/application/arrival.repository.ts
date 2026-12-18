import type { Arrival } from '@gestyx/contracts-inventory';
import { ArrivalChange, ExistingArrival } from '../domain/arrival-plan';
import { ArrivalStatus } from '../domain/arrival-status';

/** Qué arrivals se quieren ver. */
export interface ArrivalFilter {
    /** Un estado, o `receivable` = los que se pueden recibir (pending y needs_review juntos), para el escáner. */
    status: ArrivalStatus | 'receivable';
    /** Texto a buscar dentro del VIN, la placa o el número de motor. */
    search?: string;
    limit: number;
}

/** Puerto: dónde se guarda el buzón de entrada. Hoy es Postgres con TypeORM. */
export interface ArrivalRepository {
    /** Los arrivals que ya existen para esos VIN (ya normalizados), por VIN. */
    findByVins(vins: string[]): Promise<Map<string, ExistingArrival>>;

    /** Aplica todos los cambios de una sincronización de una sola vez; si algo falla, no se guarda nada. */
    save(changes: ArrivalChange[], seenAt: Date): Promise<void>;

    /** Lectura para las bandejas: los más recientes primero. Devuelve directamente el DTO del contrato. */
    list(filter: ArrivalFilter): Promise<Arrival[]>;
}

export const ArrivalRepository = Symbol('ARRIVAL_REPOSITORY');
