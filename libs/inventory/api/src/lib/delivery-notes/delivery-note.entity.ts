import { Check, Column, Entity, Index } from 'typeorm';
import { GestyxBaseEntity } from '@gestyx/api-shared';

/**
 * Guia de remision: el documento que acompana a los vehiculos cuando llegan. Se sube UNA vez y se relaciona con
 * muchas recepciones (`vehicle_receptions.delivery_note_id`); antes se subia una vez por cada VIN.
 */
@Entity('delivery_notes')
// El archivo se describe completo o no se describe: nombre y ubicacion van juntos.
@Check('CHK_delivery_notes_file', `("file_key" IS NULL) = ("file_name" IS NULL)`)
export class DeliveryNoteEntity extends GestyxBaseEntity {
  // Unico: la misma guia no se registra dos veces (justo lo que se quiere evitar). Se guarda normalizado (sin espacios, mayusculas).
  @Index({ unique: true })
  @Column({ name: 'number', type: 'varchar', comment: 'Numero de la guia tal como figura (serie-numero), normalizado: sin espacios y en mayusculas. Unico' })
  number!: string;

  @Column({ name: 'file_key', type: 'varchar', nullable: true, comment: 'Donde quedo guardado el archivo (foto o PDF de la guia); nulo si aun no se subio' })
  fileKey!: string | null;

  @Column({ name: 'file_name', type: 'varchar', nullable: true, comment: 'Nombre original del archivo subido' })
  fileName!: string | null;

  @Column({ name: 'file_mime', type: 'varchar', nullable: true, comment: 'Tipo del archivo (por ejemplo application/pdf o image/jpeg)' })
  fileMime!: string | null;

  @Column({ name: 'uploaded_by_email', type: 'varchar', nullable: true, comment: 'Quien registro la guia (correo del login con Google); nulo mientras no exista el login' })
  uploadedByEmail!: string | null;

  @Column({ name: 'notes', type: 'text', nullable: true, comment: 'Observaciones' })
  notes!: string | null;
}
