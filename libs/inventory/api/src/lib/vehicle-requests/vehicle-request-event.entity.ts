import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { GestyxBaseEntity } from '@gestyx/api-shared';
import { VehicleRequestItemEntity } from './vehicle-request-item.entity';
import { VehicleRequestEntity } from './vehicle-request.entity';

/** Diario de la solicitud: cuándo se creó y cada cambio de estado de sus vehículos, con quién lo hizo. Solo se agregan filas. */
@Entity('vehicle_request_events')
@Index(['requestId', 'occurredAt'])
@Check('CHK_vehicle_request_events_type', `"type" IN ('created', 'status_changed')`)
@Check('CHK_vehicle_request_events_status', `"to_status" IN ('sent', 'received', 'processing', 'dispatched', 'delivered', 'rejected')`)
export class VehicleRequestEventEntity extends GestyxBaseEntity {
  @Column({ name: 'request_id', type: 'uuid', comment: 'Solicitud a la que pertenece' })
  requestId!: string;

  @ManyToOne(() => VehicleRequestEntity, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({ name: 'request_id' })
  request?: VehicleRequestEntity;

  @Column({ name: 'item_id', type: 'uuid', nullable: true, comment: 'Vehiculo de la solicitud al que se refiere; nulo en created' })
  itemId!: string | null;

  @ManyToOne(() => VehicleRequestItemEntity, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'item_id' })
  item?: VehicleRequestItemEntity | null;

  @Column({ name: 'type', type: 'varchar', comment: 'created o status_changed' })
  type!: 'created' | 'status_changed';

  @Column({ name: 'to_status', type: 'varchar', comment: 'Estado al que paso (sent en created)' })
  toStatus!: 'sent' | 'received' | 'processing' | 'dispatched' | 'delivered' | 'rejected';

  @Column({ name: 'actor_email', type: 'varchar', nullable: true, comment: 'Quien lo hizo; nulo mientras no exista el login' })
  actorEmail!: string | null;

  @Column({ name: 'notes', type: 'text', nullable: true, comment: 'Observaciones o motivo del rechazo' })
  notes!: string | null;

  @Column({ name: 'occurred_at', type: 'timestamptz', comment: 'Cuando ocurrio' })
  occurredAt!: Date;
}
