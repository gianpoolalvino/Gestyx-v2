import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { GestyxBaseEntity } from '@gestyx/api-shared';
import type { VehiclePhotoKey } from '@gestyx/contracts-inventory';
import { VehicleReceptionEntity } from '../arrivals/infrastructure/vehicle-reception.entity';

/** Foto tomada al recibir un vehículo. El archivo está en el almacenamiento; aquí solo su referencia. */
@Entity('reception_photos')
@Index('UQ_reception_photos_slot', ['receptionId', 'slot'], { unique: true, where: '"slot" IS NOT NULL' })
export class ReceptionPhotoEntity extends GestyxBaseEntity {
  @Index()
  @Column({ name: 'reception_id', type: 'uuid', comment: 'Recepcion a la que pertenece' })
  receptionId!: string;

  @ManyToOne(() => VehicleReceptionEntity, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({ name: 'reception_id' })
  reception?: VehicleReceptionEntity;

  @Column({ name: 'slot', type: 'varchar', nullable: true, comment: 'Vista (front, rear, left, right); nulo = foto de detalle' })
  slot!: VehiclePhotoKey | null;

  @Column({ name: 'position', type: 'integer', comment: 'Numero de orden dentro de la recepcion' })
  position!: number;

  @Index({ unique: true })
  @Column({ name: 'file_key', type: 'varchar', comment: 'Ruta del archivo en el almacenamiento' })
  fileKey!: string;

  @Column({ name: 'file_mime', type: 'varchar', comment: 'Tipo detectado por el contenido' })
  fileMime!: string;

  @Column({ name: 'size_bytes', type: 'integer', comment: 'Tamano del archivo' })
  sizeBytes!: number;
}
