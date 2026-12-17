import { MigrationInterface, QueryRunner } from "typeorm";

export class AddVehicles1797289515392 implements MigrationInterface {
    name = 'AddVehicles1797289515392'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "vehicles" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "vin" character varying NOT NULL, "engine_number" character varying, "plate" character varying, "brand_code" character varying NOT NULL, "brand" character varying, "model_code" character varying, "model" character varying, "model_year" smallint, "mileage" integer, "color_code" character varying, "color" character varying, "warehouse_id" uuid, "location_id" uuid, "synced_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_18d8646b59304dce4af3a9e35b6" PRIMARY KEY ("id")); COMMENT ON COLUMN "vehicles"."vin" IS 'VIN del vehiculo (identificador unico)'; COMMENT ON COLUMN "vehicles"."engine_number" IS 'Numero de motor'; COMMENT ON COLUMN "vehicles"."plate" IS 'Placa'; COMMENT ON COLUMN "vehicles"."brand_code" IS 'Codigo de la marca en el DMS'; COMMENT ON COLUMN "vehicles"."brand" IS 'Nombre de la marca'; COMMENT ON COLUMN "vehicles"."model_code" IS 'Codigo del modelo en el DMS'; COMMENT ON COLUMN "vehicles"."model" IS 'Descripcion del modelo'; COMMENT ON COLUMN "vehicles"."model_year" IS 'Ano del modelo'; COMMENT ON COLUMN "vehicles"."mileage" IS 'Kilometraje'; COMMENT ON COLUMN "vehicles"."color_code" IS 'Codigo del color en el DMS'; COMMENT ON COLUMN "vehicles"."color" IS 'Nombre del color'; COMMENT ON COLUMN "vehicles"."warehouse_id" IS 'Bodega donde esta el vehiculo'; COMMENT ON COLUMN "vehicles"."location_id" IS 'Ubicacion donde esta el vehiculo'; COMMENT ON COLUMN "vehicles"."synced_at" IS 'Fecha de sincronizacion con el DMS'`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_8288ce015b69c5856cf54e07a6" ON "vehicles"  ("vin") `);
        await queryRunner.query(`ALTER TABLE "vehicles" ADD CONSTRAINT "FK_ab1a9d73c5038907d1c75b9744d" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "vehicles" ADD CONSTRAINT "FK_c123555e11ebbfc2ba518a2e67b" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "vehicles" DROP CONSTRAINT "FK_c123555e11ebbfc2ba518a2e67b"`);
        await queryRunner.query(`ALTER TABLE "vehicles" DROP CONSTRAINT "FK_ab1a9d73c5038907d1c75b9744d"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_8288ce015b69c5856cf54e07a6"`);
        await queryRunner.query(`DROP TABLE "vehicles"`);
    }

}
