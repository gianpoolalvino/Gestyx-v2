import { Check, Column, Entity, Index } from 'typeorm';
import { GestyxBaseEntity } from '@gestyx/api-shared';

/** Catálogo de tipos de solicitud de vehículos, con sus plazos. Editable en Gestyx; no viene del DMS. */
@Entity('request_types')
@Check('CHK_request_types_due_days', `"due_days" BETWEEN 1 AND 365`)
@Check('CHK_request_types_alerts', `"first_alert_days" >= 0 AND "first_alert_days" <= "final_alert_days" AND "final_alert_days" <= "due_days"`)
export class RequestTypeEntity extends GestyxBaseEntity {
  @Index({ unique: true })
  @Column({ name: 'code', type: 'varchar', comment: 'Clave estable para el codigo (p. ej. delivery); no cambia aunque se renombre el tipo' })
  code!: string;

  @Index({ unique: true })
  @Column({ name: 'name', type: 'varchar', comment: 'Nombre para mostrar (p. ej. Entrega)' })
  name!: string;

  @Column({ name: 'due_days', type: 'smallint', comment: 'Dias que se tienen para atender la solicitud' })
  dueDays!: number;

  @Column({ name: 'first_alert_days', type: 'smallint', comment: 'A partir de que dia se avisa por primera vez que se esta atrasando' })
  firstAlertDays!: number;

  @Column({ name: 'final_alert_days', type: 'smallint', comment: 'A partir de que dia se da el aviso final' })
  finalAlertDays!: number;

  @Column({ name: 'is_active', type: 'boolean', default: true, comment: 'Si se puede usar en solicitudes nuevas; los inactivos se conservan por las solicitudes viejas' })
  isActive!: boolean;
}
