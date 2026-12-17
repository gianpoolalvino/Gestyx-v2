import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { GestyxBaseEntity } from '@gestyx/api-shared';
import { WarehouseEntity } from '../warehouses/warehouse.entity';

@Entity('locations')
@Index(['warehouseId', 'dmsCode'], { unique: true })
export class LocationEntity extends GestyxBaseEntity {
  @Column({ name: 'warehouse_id', type: 'uuid', comment: 'Bodega a la que pertenece la ubicacion' })
  warehouseId!: string;

  @ManyToOne(() => WarehouseEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'warehouse_id' })
  warehouse?: WarehouseEntity;

  @Column({ name: 'dms_code', type: 'varchar', comment: 'Codigo de la ubicacion en el DMS (unico dentro de su bodega)' })
  dmsCode!: string;

  @Column({ name: 'name', type: 'varchar', comment: 'Nombre de la ubicacion' })
  name!: string;

  @Column({ name: 'is_active', type: 'boolean', default: true, comment: 'Indica si la ubicacion esta activa o no' })
  isActive!: boolean;

  @Column({ name: 'synced_at', type: 'timestamptz', nullable: true, comment: 'Fecha de sincronizacion con el DMS' })
  syncedAt!: Date | null;
}
