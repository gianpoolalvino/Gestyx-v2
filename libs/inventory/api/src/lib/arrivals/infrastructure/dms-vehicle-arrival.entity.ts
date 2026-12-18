import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { GestyxBaseEntity } from '@gestyx/api-shared';
import { VehicleEntity } from '../../vehicles/vehicle.entity';
import { ArrivalReviewReason, ArrivalStatus } from '../domain/arrival-status';

@Entity('dms_vehicle_arrivals')
@Index(['status', 'createdAt'])
@Check('CHK_dms_vehicle_arrivals_status', `"status" IN ('pending', 'needs_review', 'registered', 'discarded')`)
@Check('CHK_dms_vehicle_arrivals_registered_has_vehicle', `("status" = 'registered') = ("vehicle_id" IS NOT NULL)`)
export class DmsVehicleArrivalEntity extends GestyxBaseEntity {
  @Index({ unique: true })
  @Column({ name: 'vin', type: 'varchar', comment: 'VIN normalizado (mayusculas, sin espacios). Identifica al vehiculo en el buzon' })
  vin!: string;

  @Column({ name: 'engine_number', type: 'varchar', nullable: true, comment: 'Numero de motor segun el DMS' })
  engineNumber!: string | null;

  @Column({ name: 'plate', type: 'varchar', nullable: true, comment: 'Placa segun el DMS' })
  plate!: string | null;

  @Column({ name: 'brand_code', type: 'varchar', nullable: true, comment: 'Codigo de la marca en el DMS' })
  brandCode!: string | null;

  @Column({ name: 'brand', type: 'varchar', nullable: true, comment: 'Nombre de la marca' })
  brand!: string | null;

  @Column({ name: 'model_code', type: 'varchar', nullable: true, comment: 'Codigo del modelo en el DMS' })
  modelCode!: string | null;

  @Column({ name: 'model', type: 'varchar', nullable: true, comment: 'Descripcion del modelo' })
  model!: string | null;

  @Column({ name: 'model_year', type: 'smallint', nullable: true, comment: 'Ano del modelo' })
  modelYear!: number | null;

  @Column({ name: 'mileage', type: 'integer', nullable: true, comment: 'Kilometraje segun el DMS' })
  mileage!: number | null;

  @Column({ name: 'color_code', type: 'varchar', nullable: true, comment: 'Codigo del color en el DMS' })
  colorCode!: string | null;

  @Column({ name: 'color', type: 'varchar', nullable: true, comment: 'Nombre del color' })
  color!: string | null;

  @Column({ name: 'warehouse_dms_id', type: 'varchar', nullable: true, comment: 'Codigo de la bodega segun el DMS (se une con warehouses.dms_id; sin FK a proposito)' })
  warehouseDmsId!: string | null;

  @Column({ name: 'location_dms_code', type: 'varchar', nullable: true, comment: 'Codigo de la ubicacion segun el DMS (sin FK a proposito)' })
  locationDmsCode!: string | null;

  @Column({ name: 'payload_hash', type: 'varchar', comment: 'Huella de los datos normalizados; si cambia, el DMS modifico algo' })
  payloadHash!: string;

  @Column({ name: 'status', type: 'varchar', default: 'pending', comment: 'pending, needs_review, registered o discarded' })
  status!: ArrivalStatus;

  @Column({ name: 'review_reason', type: 'varchar', nullable: true, comment: 'Motivo por el que esta en needs_review; nulo en los demas estados' })
  reviewReason!: ArrivalReviewReason | null;

  @Column({ name: 'last_seen_at', type: 'timestamptz', comment: 'Ultima vez que el DMS mostro este vehiculo (la vista solo trae el mes en curso: no verlo no significa que salio)' })
  lastSeenAt!: Date;

  // Un vehiculo sale de un solo arrival. Un arrival registrado siempre tiene vehiculo (ver el CHECK de arriba).
  @Index({ unique: true })
  @Column({ name: 'vehicle_id', type: 'uuid', nullable: true, comment: 'Vehiculo creado al recibir este arrival; nulo mientras no este registrado' })
  vehicleId!: string | null;

  @ManyToOne(() => VehicleEntity, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'vehicle_id' })
  vehicle?: VehicleEntity | null;
}
