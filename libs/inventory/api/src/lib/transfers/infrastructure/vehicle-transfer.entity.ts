import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { GestyxBaseEntity } from '@gestyx/api-shared';
import { BoxEntity } from '../../boxes/box.entity';
import { LocationEntity } from '../../locations/location.entity';
import { VehicleEntity } from '../../vehicles/vehicle.entity';

/**
 * Traslado de un vehículo de una ubicación a otra de la misma bodega. Se envía (el vehículo ya queda en la ubicación destino)
 * y el destino confirma la recepción. Una fila por traslado; cada paso deja además su evento en `vehicle_events`.
 */
@Entity('vehicle_transfers')
@Index(['status', 'sentAt'])
// Un vehículo no puede tener dos traslados sin confirmar a la vez: al enviar uno nuevo, el anterior pasa a `superseded`.
@Index('UQ_vehicle_transfers_one_in_transit', ['vehicleId'], { unique: true, where: `"status" = 'in_transit'` })
@Check('CHK_vehicle_transfers_status', `"status" IN ('in_transit', 'received', 'superseded')`)
// Recibido si y solo si tiene fecha de recepción.
@Check('CHK_vehicle_transfers_received_at', `("status" = 'received') = ("received_at" IS NOT NULL)`)
@Check('CHK_vehicle_transfers_different_locations', `"from_location_id" <> "to_location_id"`)
export class VehicleTransferEntity extends GestyxBaseEntity {
  @Index()
  @Column({ name: 'vehicle_id', type: 'uuid', comment: 'Vehiculo que se traslada' })
  vehicleId!: string;

  @ManyToOne(() => VehicleEntity, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({ name: 'vehicle_id' })
  vehicle?: VehicleEntity;

  @Column({ name: 'from_location_id', type: 'uuid', comment: 'Ubicacion de la que sale' })
  fromLocationId!: string;

  @ManyToOne(() => LocationEntity, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({ name: 'from_location_id' })
  fromLocation?: LocationEntity;

  @Column({ name: 'from_box_id', type: 'uuid', nullable: true, comment: 'Box del que sale (si tenia)' })
  fromBoxId!: string | null;

  @ManyToOne(() => BoxEntity, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'from_box_id' })
  fromBox?: BoxEntity | null;

  @Column({ name: 'to_location_id', type: 'uuid', comment: 'Ubicacion a la que va (debe ser de la misma bodega que el vehiculo)' })
  toLocationId!: string;

  @ManyToOne(() => LocationEntity, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({ name: 'to_location_id' })
  toLocation?: LocationEntity;

  @Column({ name: 'to_box_id', type: 'uuid', nullable: true, comment: 'Box de destino (opcional; debe ser de la ubicacion destino)' })
  toBoxId!: string | null;

  @ManyToOne(() => BoxEntity, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'to_box_id' })
  toBox?: BoxEntity | null;

  @Column({ name: 'status', type: 'varchar', default: 'in_transit', comment: 'in_transit: enviado, falta que el destino confirme; received: confirmado; superseded: el vehiculo se volvio a trasladar antes de confirmarse' })
  status!: 'in_transit' | 'received' | 'superseded';

  @Column({ name: 'sent_at', type: 'timestamptz', comment: 'Cuando se envio' })
  sentAt!: Date;

  @Column({ name: 'sent_by_email', type: 'varchar', nullable: true, comment: 'Quien lo envio (correo del login con Google); nulo mientras no exista el login' })
  sentByEmail!: string | null;

  @Column({ name: 'received_at', type: 'timestamptz', nullable: true, comment: 'Cuando el destino confirmo la recepcion' })
  receivedAt!: Date | null;

  @Column({ name: 'received_by_email', type: 'varchar', nullable: true, comment: 'Quien confirmo la recepcion' })
  receivedByEmail!: string | null;

  @Column({ name: 'carrier', type: 'varchar', nullable: true, comment: 'Transportista (texto libre)' })
  carrier!: string | null;

  @Column({ name: 'driver', type: 'varchar', nullable: true, comment: 'Conductor (texto libre)' })
  driver!: string | null;

  @Column({ name: 'truck_plate', type: 'varchar', nullable: true, comment: 'Placa del vehiculo que lo transporta' })
  truckPlate!: string | null;

  @Column({ name: 'notes', type: 'text', nullable: true, comment: 'Observaciones al enviar' })
  notes!: string | null;

  @Column({ name: 'receive_notes', type: 'text', nullable: true, comment: 'Observaciones al recibir' })
  receiveNotes!: string | null;
}
