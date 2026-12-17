import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { GestyxBaseEntity } from '@gestyx/api-shared';
import { BoxEntity } from '../boxes/box.entity';
import { LocationEntity } from '../locations/location.entity';
import { WarehouseEntity } from '../warehouses/warehouse.entity';

@Entity('vehicles')
export class VehicleEntity extends GestyxBaseEntity {
  @Index({ unique: true })
  @Column({ name: 'vin', type: 'varchar', comment: 'VIN del vehiculo (identificador unico)' })
  vin!: string;

  @Column({ name: 'engine_number', type: 'varchar', nullable: true, comment: 'Numero de motor' })
  engineNumber!: string | null;

  @Column({ name: 'plate', type: 'varchar', nullable: true, comment: 'Placa' })
  plate!: string | null;

  @Column({ name: 'brand_code', type: 'varchar', comment: 'Codigo de la marca en el DMS' })
  brandCode!: string;

  @Column({ name: 'brand', type: 'varchar', nullable: true, comment: 'Nombre de la marca' })
  brand!: string | null;

  @Column({ name: 'model_code', type: 'varchar', nullable: true, comment: 'Codigo del modelo en el DMS' })
  modelCode!: string | null;

  @Column({ name: 'model', type: 'varchar', nullable: true, comment: 'Descripcion del modelo' })
  model!: string | null;

  @Column({ name: 'model_year', type: 'smallint', nullable: true, comment: 'Ano del modelo' })
  modelYear!: number | null;

  @Column({ name: 'mileage', type: 'integer', nullable: true, comment: 'Kilometraje' })
  mileage!: number | null;

  @Column({ name: 'color_code', type: 'varchar', nullable: true, comment: 'Codigo del color en el DMS' })
  colorCode!: string | null;

  @Column({ name: 'color', type: 'varchar', nullable: true, comment: 'Nombre del color' })
  color!: string | null;

  @Column({ name: 'warehouse_id', type: 'uuid', nullable: true, comment: 'Bodega donde esta el vehiculo' })
  warehouseId!: string | null;

  @ManyToOne(() => WarehouseEntity, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'warehouse_id' })
  warehouse?: WarehouseEntity | null;

  @Column({ name: 'location_id', type: 'uuid', nullable: true, comment: 'Ubicacion donde esta el vehiculo' })
  locationId!: string | null;

  @ManyToOne(() => LocationEntity, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'location_id' })
  location?: LocationEntity | null;

  @Column({ name: 'box_id', type: 'uuid', nullable: true, comment: 'Box (dentro de la ubicacion) donde esta el vehiculo; se asigna en Gestyx' })
  boxId!: string | null;

  @ManyToOne(() => BoxEntity, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'box_id' })
  box?: BoxEntity | null;

  @Column({ name: 'synced_at', type: 'timestamptz', nullable: true, comment: 'Fecha de sincronizacion con el DMS' })
  syncedAt!: Date | null;
}
