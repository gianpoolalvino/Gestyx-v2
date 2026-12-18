import { Check, Column, Entity, Generated, Index, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import { GestyxBaseEntity } from '@gestyx/api-shared';
import { LocationEntity } from '../locations/location.entity';
import { RequestTypeEntity } from '../request-types/request-type.entity';
import type { VehicleRequestItemEntity } from './vehicle-request-item.entity';

/**
 * Solicitud de vehículos: alguien pide uno o varios vehículos para una ubicación, con un motivo (el tipo). Los vehículos van en
 * `vehicle_request_items`, cada uno con su propio estado; el `status` de aquí sale de ellos y se guarda para poder filtrar.
 */
@Entity('vehicle_requests')
@Index(['status', 'createdAt'])
@Check('CHK_vehicle_requests_status', `"status" IN ('sent', 'received', 'processing', 'dispatched', 'delivered', 'rejected')`)
export class VehicleRequestEntity extends GestyxBaseEntity {
  @Index({ unique: true })
  @Generated('increment')
  @Column({ name: 'number', type: 'int', comment: 'Numero correlativo que ve la persona (el id es un UUID)' })
  number!: number;

  @Column({ name: 'request_type_id', type: 'uuid', comment: 'Tipo de solicitud (entrega, taller...); de el salen los plazos' })
  requestTypeId!: string;

  @ManyToOne(() => RequestTypeEntity, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({ name: 'request_type_id' })
  type?: RequestTypeEntity;

  @Index()
  @Column({ name: 'destination_location_id', type: 'uuid', comment: 'Ubicacion a la que se piden los vehiculos' })
  destinationLocationId!: string;

  @ManyToOne(() => LocationEntity, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({ name: 'destination_location_id' })
  destinationLocation?: LocationEntity;

  @Column({ name: 'required_date', type: 'date', comment: 'Fecha en que se necesitan los vehiculos' })
  requiredDate!: string;

  @Column({ name: 'comment', type: 'text', nullable: true, comment: 'Comentario de quien pide' })
  comment!: string | null;

  @Column({ name: 'status', type: 'varchar', default: 'sent', comment: 'Sale de los vehiculos: el del que va mas atrasado entre los abiertos; delivered/rejected cuando todos terminaron' })
  status!: 'sent' | 'received' | 'processing' | 'dispatched' | 'delivered' | 'rejected';

  @Column({ name: 'requested_by_email', type: 'varchar', nullable: true, comment: 'Quien la pidio (correo del login con Google); nulo mientras no exista el login' })
  requestedByEmail!: string | null;

  @OneToMany('VehicleRequestItemEntity', (item: VehicleRequestItemEntity) => item.request)
  items?: VehicleRequestItemEntity[];
}
