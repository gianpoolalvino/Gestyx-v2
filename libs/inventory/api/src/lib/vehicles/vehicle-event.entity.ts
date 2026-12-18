import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { GestyxBaseEntity } from '@gestyx/api-shared';
import type { VehicleEventType } from '@gestyx/contracts-inventory';
import { VehicleReceptionEntity } from '../arrivals/infrastructure/vehicle-reception.entity';
import { BoxEntity } from '../boxes/box.entity';
import { LocationEntity } from '../locations/location.entity';
import { VehicleTransferEntity } from '../transfers/infrastructure/vehicle-transfer.entity';
import { VehicleEntity } from './vehicle.entity';

/**
 * Diario de un vehiculo. Solo se agregan filas: nunca se editan ni se borran (lo impide un trigger de la base,
 * ver la migracion AddVehicleEvents).
 */
@Entity('vehicle_events')
@Index(['vehicleId', 'occurredAt'])
@Check('CHK_vehicle_events_type', `"type" IN ('received', 'box_changed', 'reception_edited', 'transfer_sent', 'transfer_received')`)
// Un evento 'received' tiene su recepcion, y solo ese tipo la tiene.
@Check('CHK_vehicle_events_received_has_reception', `("type" = 'received') = ("reception_id" IS NOT NULL)`)
// Un evento de traslado tiene su traslado, y solo esos tipos lo tienen.
@Check('CHK_vehicle_events_transfer_has_transfer', `("type" IN ('transfer_sent', 'transfer_received')) = ("transfer_id" IS NOT NULL)`)
export class VehicleEventEntity extends GestyxBaseEntity {
  @Column({ name: 'vehicle_id', type: 'uuid', comment: 'Vehiculo al que le paso esto' })
  vehicleId!: string;

  @ManyToOne(() => VehicleEntity, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({ name: 'vehicle_id' })
  vehicle?: VehicleEntity;

  @Column({ name: 'type', type: 'varchar', comment: 'Que paso: received (se recibio del buzon), box_changed (se asigno o quito el box), reception_edited (se corrigieron datos de la recepcion; en notes, que se corrigio), transfer_sent (se envio a otra ubicacion), transfer_received (el destino confirmo la recepcion)' })
  type!: VehicleEventType;

  @Column({ name: 'occurred_at', type: 'timestamptz', comment: 'Cuando ocurrio' })
  occurredAt!: Date;

  @Column({ name: 'actor_email', type: 'varchar', nullable: true, comment: 'Quien lo hizo (correo del login con Google); nulo mientras no exista el login' })
  actorEmail!: string | null;

  @Column({ name: 'from_location_id', type: 'uuid', nullable: true, comment: 'Ubicacion de la que salio (movimientos)' })
  fromLocationId!: string | null;

  @ManyToOne(() => LocationEntity, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'from_location_id' })
  fromLocation?: LocationEntity | null;

  @Column({ name: 'to_location_id', type: 'uuid', nullable: true, comment: 'Ubicacion a la que llego' })
  toLocationId!: string | null;

  @ManyToOne(() => LocationEntity, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'to_location_id' })
  toLocation?: LocationEntity | null;

  @Column({ name: 'from_box_id', type: 'uuid', nullable: true, comment: 'Box del que salio' })
  fromBoxId!: string | null;

  @ManyToOne(() => BoxEntity, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'from_box_id' })
  fromBox?: BoxEntity | null;

  @Column({ name: 'to_box_id', type: 'uuid', nullable: true, comment: 'Box al que llego' })
  toBoxId!: string | null;

  @ManyToOne(() => BoxEntity, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'to_box_id' })
  toBox?: BoxEntity | null;

  @Column({ name: 'reception_id', type: 'uuid', nullable: true, comment: 'Solo en received: la recepcion que lo origino' })
  receptionId!: string | null;

  @ManyToOne(() => VehicleReceptionEntity, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'reception_id' })
  reception?: VehicleReceptionEntity | null;

  @Column({ name: 'transfer_id', type: 'uuid', nullable: true, comment: 'Solo en transfer_sent y transfer_received: el traslado que lo origino' })
  transferId!: string | null;

  @ManyToOne(() => VehicleTransferEntity, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'transfer_id' })
  transfer?: VehicleTransferEntity | null;

  @Column({ name: 'notes', type: 'text', nullable: true, comment: 'Observaciones' })
  notes!: string | null;
}
