import { MigrationInterface, QueryRunner } from "typeorm";

export class AddReceptionPhotos1797700000000 implements MigrationInterface {
    name = 'AddReceptionPhotos1797700000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "reception_photos" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "reception_id" uuid NOT NULL, "slot" character varying, "position" integer NOT NULL, "file_key" character varying NOT NULL, "file_mime" character varying NOT NULL, "size_bytes" integer NOT NULL, CONSTRAINT "PK_reception_photos" PRIMARY KEY ("id"))`);
        await queryRunner.query(`COMMENT ON COLUMN "reception_photos"."reception_id" IS 'Recepcion a la que pertenece'`);
        await queryRunner.query(`COMMENT ON COLUMN "reception_photos"."slot" IS 'Vista (front, rear, left, right); nulo = foto de detalle'`);
        await queryRunner.query(`COMMENT ON COLUMN "reception_photos"."position" IS 'Numero de orden dentro de la recepcion'`);
        await queryRunner.query(`COMMENT ON COLUMN "reception_photos"."file_key" IS 'Ruta del archivo en el almacenamiento'`);
        await queryRunner.query(`COMMENT ON COLUMN "reception_photos"."file_mime" IS 'Tipo detectado por el contenido'`);
        await queryRunner.query(`COMMENT ON COLUMN "reception_photos"."size_bytes" IS 'Tamano del archivo'`);
        await queryRunner.query(`CREATE INDEX "IDX_ffafb59f7bbd87badca4ee7ec4" ON "reception_photos" ("reception_id")`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_efa5530e382d0dbd22427023e0" ON "reception_photos" ("file_key")`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_reception_photos_slot" ON "reception_photos" ("reception_id", "slot") WHERE "slot" IS NOT NULL`);
        await queryRunner.query(`ALTER TABLE "reception_photos" ADD CONSTRAINT "FK_ffafb59f7bbd87badca4ee7ec47" FOREIGN KEY ("reception_id") REFERENCES "vehicle_receptions"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "reception_photos"`);
    }
}
