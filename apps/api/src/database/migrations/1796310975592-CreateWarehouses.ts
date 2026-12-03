import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateWarehouses1796310975592 implements MigrationInterface {
    name = 'CreateWarehouses1796310975592'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
        await queryRunner.query(`
            CREATE TABLE "warehouses" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "dms_id" character varying NOT NULL,
                "name" character varying NOT NULL,
                "is_active" boolean NOT NULL DEFAULT true,
                "synced_at" TIMESTAMP WITH TIME ZONE,
                CONSTRAINT "UQ_eab599583d040b287165b2f055e" UNIQUE ("dms_id"),
                CONSTRAINT "PK_56ae21ee2432b2270b48867e4be" PRIMARY KEY ("id")
            );
            COMMENT ON COLUMN "warehouses"."dms_id" IS 'Codigo de la bodega en el sistema DMS';
            COMMENT ON COLUMN "warehouses"."name" IS 'Nombre de la bodega';
            COMMENT ON COLUMN "warehouses"."is_active" IS 'Indica si la bodega esta activa o no';
            COMMENT ON COLUMN "warehouses"."synced_at" IS 'Fecha de sincronizacion con el sistema DMS'
        `);
        await queryRunner.query(`
            CREATE TABLE "employees" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "firstName" character varying NOT NULL,
                "lastName" character varying NOT NULL,
                "position" character varying NOT NULL,
                "area" character varying NOT NULL,
                CONSTRAINT "PK_b9535a98350d5b26e7eb0c26af4" PRIMARY KEY ("id")
            )
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DROP TABLE "employees"
        `);
        await queryRunner.query(`
            DROP TABLE "warehouses"
        `);
    }

}
