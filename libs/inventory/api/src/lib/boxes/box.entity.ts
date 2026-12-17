import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { GestyxBaseEntity } from '@gestyx/api-shared';
import { LocationEntity } from '../locations/location.entity';

@Entity('boxes')
@Index(['locationId', 'name'], { unique: true })
export class BoxEntity extends GestyxBaseEntity {
  @Column({ name: 'location_id', type: 'uuid', comment: 'Ubicacion a la que pertenece el box' })
  locationId!: string;

  @ManyToOne(() => LocationEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'location_id' })
  location?: LocationEntity;

  @Column({ name: 'name', type: 'varchar', comment: 'Nombre del box (unico dentro de su ubicacion)' })
  name!: string;

  @Column({ name: 'is_active', type: 'boolean', default: true, comment: 'Indica si el box esta activo o no' })
  isActive!: boolean;
}
