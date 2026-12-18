import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { GestyxBaseEntity } from '@gestyx/api-shared';
import { VehicleEntity } from '../vehicles/vehicle.entity';
import { VehicleRequestEntity } from './vehicle-request.entity';

/** Un vehículo dentro de una solicitud, con su propio estado. */
@Entity('vehicle_request_items')
@Index(['requestId', 'vehicleId'], { unique: true })
// Un vehículo solo puede estar en una solicitud abierta a la vez (si no, dos personas se lo disputarían).
@Index('UQ_vehicle_request_items_one_open', ['vehicleId'], { unique: true, where: `"status" NOT IN ('delivered', 'rejected')` })
@Check('CHK_vehicle_request_items_status', `"status" IN ('sent', 'received', 'processing', 'dispatched', 'delivered', 'rejected')`)
// El motivo solo existe (y es obligatorio) cuando se rechazó.
@Check('CHK_vehicle_request_items_reject_reason', `("status" = 'rejected') = ("reject_reason" IS NOT NULL)`)
export class VehicleRequestItemEntity extends GestyxBaseEntity {
  @Index()
  @Column({ name: 'request_id', type: 'uuid', comment: 'Solicitud a la que pertenece' })
  requestId!: string;

  @ManyToOne(() => VehicleRequestEntity, (request) => request.items, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({ name: 'request_id' })
  request?: VehicleRequestEntity;

  @Column({ name: 'vehicle_id', type: 'uuid', comment: 'Vehiculo pedido' })
  vehicleId!: string;

  @ManyToOne(() => VehicleEntity, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({ name: 'vehicle_id' })
  vehicle?: VehicleEntity;

  @Column({ name: 'status', type: 'varchar', default: 'sent', comment: 'sent, received, processing, dispatched, delivered o rejected' })
  status!: 'sent' | 'received' | 'processing' | 'dispatched' | 'delivered' | 'rejected';

  @Column({ name: 'reject_reason', type: 'text', nullable: true, comment: 'Motivo del rechazo; obligatorio si status = rejected' })
  rejectReason!: string | null;

  @Column({ name: 'status_changed_at', type: 'timestamptz', comment: 'Cuando cambio por ultima vez de estado' })
  statusChangedAt!: Date;
}
