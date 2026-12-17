import { MigrationInterface, QueryRunner } from "typeorm";

export class AddLocations1797268873447 implements MigrationInterface {
    name = 'AddLocations1797268873447'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "locations" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "warehouse_id" uuid NOT NULL, "dms_code" character varying NOT NULL, "name" character varying NOT NULL, "is_active" boolean NOT NULL DEFAULT true, "synced_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_7cc1c9e3853b94816c094825e74" PRIMARY KEY ("id")); COMMENT ON COLUMN "locations"."warehouse_id" IS 'Bodega a la que pertenece la ubicacion'; COMMENT ON COLUMN "locations"."dms_code" IS 'Codigo de la ubicacion en el DMS (unico dentro de su bodega)'; COMMENT ON COLUMN "locations"."name" IS 'Nombre de la ubicacion'; COMMENT ON COLUMN "locations"."is_active" IS 'Indica si la ubicacion esta activa o no'; COMMENT ON COLUMN "locations"."synced_at" IS 'Fecha de sincronizacion con el DMS'`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_3a066b2676cd11b79e905fd121" ON "locations"  ("warehouse_id", "dms_code") `);
        await queryRunner.query(`ALTER TABLE "locations" ADD CONSTRAINT "FK_381b76bcfaa0853f31db0d65dce" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "locations" DROP CONSTRAINT "FK_381b76bcfaa0853f31db0d65dce"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_3a066b2676cd11b79e905fd121"`);
        await queryRunner.query(`DROP TABLE "locations"`);
    }

}
