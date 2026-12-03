import {
  Column,
  Entity,
} from 'typeorm';
import { GestyxBaseEntity } from '@gestyx/api-shared';

@Entity('warehouses')
export class WarehouseEntity extends GestyxBaseEntity {
    @Column({name:'dms_id',type:'varchar', unique:true, comment:'Codigo de la bodega en el sistema DMS'})
    dmsId!: string;

    @Column({name:'name',type:'varchar', comment:'Nombre de la bodega'})
    name!: string;

    @Column({name:'is_active',type:'boolean', default:true, comment:'Indica si la bodega esta activa o no'})
    isActive!: boolean;

    @Column({ name: 'synced_at', type: 'timestamptz', nullable: true, comment: 'Fecha de sincronizacion con el sistema DMS' })
    syncedAt!: Date | null; 
}