import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { GestyxBaseEntity } from '@gestyx/api-shared';
import type { ReceptionChecklist } from '@gestyx/contracts-inventory';
import { BoxEntity } from '../../boxes/box.entity';
import { DeliveryNoteEntity } from '../../delivery-notes/delivery-note.entity';
import { LocationEntity } from '../../locations/location.entity';
import { VehicleEntity } from '../../vehicles/vehicle.entity';
import { DmsVehicleArrivalEntity } from './dms-vehicle-arrival.entity';

/** Confirmación física de que un vehículo del buzón llegó. Al registrarla se crea el vehículo. */
@Entity('vehicle_receptions')
@Index(['status', 'receivedAt'])
@Check('CHK_vehicle_receptions_status', `"status" IN ('in_progress', 'completed')`)
// Completada si y solo si tiene fecha de cierre.
@Check('CHK_vehicle_receptions_completed_at', `("status" = 'completed') = ("completed_at" IS NOT NULL)`)
export class VehicleReceptionEntity extends GestyxBaseEntity {
  // Único: un arrival se recibe una sola vez. Es la última defensa contra la doble recepción.
  @Index({ unique: true })
  @Column({ name: 'arrival_id', type: 'uuid', comment: 'Arrival del buzon del que sale esta recepcion (unico: se recibe una sola vez)' })
  arrivalId!: string;

  @ManyToOne(() => DmsVehicleArrivalEntity, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({ name: 'arrival_id' })
  arrival?: DmsVehicleArrivalEntity;

  @Index()
  @Column({ name: 'vehicle_id', type: 'uuid', comment: 'Vehiculo creado al registrar la recepcion' })
  vehicleId!: string;

  @ManyToOne(() => VehicleEntity, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({ name: 'vehicle_id' })
  vehicle?: VehicleEntity;

  @Column({ name: 'location_id', type: 'uuid', comment: 'Ubicacion donde se dejo el vehiculo (debe ser de la bodega del vehiculo)' })
  locationId!: string;

  @ManyToOne(() => LocationEntity, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({ name: 'location_id' })
  location?: LocationEntity;

  @Column({ name: 'box_id', type: 'uuid', nullable: true, comment: 'Box donde se dejo el vehiculo (debe ser de la ubicacion); opcional' })
  boxId!: string | null;

  @ManyToOne(() => BoxEntity, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'box_id' })
  box?: BoxEntity | null;

  @Column({ name: 'status', type: 'varchar', default: 'in_progress', comment: 'in_progress: el registro de la tanda sigue abierto y el vehiculo esta oculto; completed: tanda cerrada' })
  status!: 'in_progress' | 'completed';

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true, comment: 'Cuando se cerro la tanda; nulo mientras siga in_progress' })
  completedAt!: Date | null;

  @Index()
  @Column({ name: 'delivery_note_id', type: 'uuid', nullable: true, comment: 'Guia de remision con la que llego (una guia, muchas recepciones); opcional, se puede adjuntar despues' })
  deliveryNoteId!: string | null;

  @ManyToOne(() => DeliveryNoteEntity, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'delivery_note_id' })
  deliveryNote?: DeliveryNoteEntity | null;

  @Column({ name: 'mileage', type: 'integer', nullable: true, comment: 'Kilometraje al recibirlo' })
  mileage!: number | null;

  @Column({ name: 'received_by_email', type: 'varchar', nullable: true, comment: 'Quien lo recibio (correo del login con Google); nulo mientras no exista el login' })
  receivedByEmail!: string | null;

  @Column({ name: 'received_at', type: 'timestamptz', comment: 'Cuando se recibio' })
  receivedAt!: Date;

  @Column({ name: 'notes', type: 'text', nullable: true, comment: 'Observaciones' })
  notes!: string | null;

  @Column({ name: 'checklist', type: 'jsonb', nullable: true, comment: 'Checklist de ingreso (JSON: version, items si/no, copias de llaves, otros accesorios); nulo si no se lleno' })
  checklist!: ReceptionChecklist | null;
}
