import { MigrationInterface, QueryRunner } from "typeorm";

export class AddDeliveryNotes1797609410429 implements MigrationInterface {
    name = 'AddDeliveryNotes1797609410429'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "delivery_notes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "number" character varying NOT NULL, "file_key" character varying, "file_name" character varying, "file_mime" character varying, "uploaded_by_email" character varying, "notes" text, CONSTRAINT "CHK_delivery_notes_file" CHECK (("file_key" IS NULL) = ("file_name" IS NULL)), CONSTRAINT "PK_8ba22b28b7392ac676c680dd5d2" PRIMARY KEY ("id")); COMMENT ON COLUMN "delivery_notes"."number" IS 'Numero de la guia tal como figura (serie-numero), normalizado: sin espacios y en mayusculas. Unico'; COMMENT ON COLUMN "delivery_notes"."file_key" IS 'Donde quedo guardado el archivo (foto o PDF de la guia); nulo si aun no se subio'; COMMENT ON COLUMN "delivery_notes"."file_name" IS 'Nombre original del archivo subido'; COMMENT ON COLUMN "delivery_notes"."file_mime" IS 'Tipo del archivo (por ejemplo application/pdf o image/jpeg)'; COMMENT ON COLUMN "delivery_notes"."uploaded_by_email" IS 'Quien registro la guia (correo del login con Google); nulo mientras no exista el login'; COMMENT ON COLUMN "delivery_notes"."notes" IS 'Observaciones'`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_469c6ba0fdf1d0144f557ad3d5" ON "delivery_notes"  ("number") `);
        await queryRunner.query(`ALTER TABLE "vehicle_receptions" ADD "delivery_note_id" uuid`);
        await queryRunner.query(`COMMENT ON COLUMN "vehicle_receptions"."delivery_note_id" IS 'Guia de remision con la que llego (una guia, muchas recepciones); opcional, se puede adjuntar despues'`);
        await queryRunner.query(`CREATE INDEX "IDX_d39e08aafd3857dc639907c7e4" ON "vehicle_receptions"  ("delivery_note_id") `);
        await queryRunner.query(`ALTER TABLE "vehicle_receptions" ADD CONSTRAINT "FK_d39e08aafd3857dc639907c7e4b" FOREIGN KEY ("delivery_note_id") REFERENCES "delivery_notes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "vehicle_receptions" DROP CONSTRAINT "FK_d39e08aafd3857dc639907c7e4b"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_d39e08aafd3857dc639907c7e4"`);
        await queryRunner.query(`COMMENT ON COLUMN "vehicle_receptions"."delivery_note_id" IS 'Guia de remision con la que llego (una guia, muchas recepciones); opcional, se puede adjuntar despues'`);
        await queryRunner.query(`ALTER TABLE "vehicle_receptions" DROP COLUMN "delivery_note_id"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_469c6ba0fdf1d0144f557ad3d5"`);
        await queryRunner.query(`DROP TABLE "delivery_notes"`);
    }

}
