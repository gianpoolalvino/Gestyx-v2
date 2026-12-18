import { MigrationInterface, QueryRunner } from "typeorm";

export class AddDmsVehicleArrivals1797603866341 implements MigrationInterface {
    name = 'AddDmsVehicleArrivals1797603866341'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "dms_vehicle_arrivals" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "vin" character varying NOT NULL, "engine_number" character varying, "plate" character varying, "brand_code" character varying, "brand" character varying, "model_code" character varying, "model" character varying, "model_year" smallint, "mileage" integer, "color_code" character varying, "color" character varying, "warehouse_dms_id" character varying, "location_dms_code" character varying, "payload_hash" character varying NOT NULL, "status" character varying NOT NULL DEFAULT 'pending', "review_reason" character varying, "last_seen_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "CHK_dms_vehicle_arrivals_status" CHECK ("status" IN ('pending', 'needs_review', 'registered', 'discarded')), CONSTRAINT "PK_1f3a92b4bdc160e9c7cc0dc35b6" PRIMARY KEY ("id")); COMMENT ON COLUMN "dms_vehicle_arrivals"."vin" IS 'VIN normalizado (mayusculas, sin espacios). Identifica al vehiculo en el buzon'; COMMENT ON COLUMN "dms_vehicle_arrivals"."engine_number" IS 'Numero de motor segun el DMS'; COMMENT ON COLUMN "dms_vehicle_arrivals"."plate" IS 'Placa segun el DMS'; COMMENT ON COLUMN "dms_vehicle_arrivals"."brand_code" IS 'Codigo de la marca en el DMS'; COMMENT ON COLUMN "dms_vehicle_arrivals"."brand" IS 'Nombre de la marca'; COMMENT ON COLUMN "dms_vehicle_arrivals"."model_code" IS 'Codigo del modelo en el DMS'; COMMENT ON COLUMN "dms_vehicle_arrivals"."model" IS 'Descripcion del modelo'; COMMENT ON COLUMN "dms_vehicle_arrivals"."model_year" IS 'Ano del modelo'; COMMENT ON COLUMN "dms_vehicle_arrivals"."mileage" IS 'Kilometraje segun el DMS'; COMMENT ON COLUMN "dms_vehicle_arrivals"."color_code" IS 'Codigo del color en el DMS'; COMMENT ON COLUMN "dms_vehicle_arrivals"."color" IS 'Nombre del color'; COMMENT ON COLUMN "dms_vehicle_arrivals"."warehouse_dms_id" IS 'Codigo de la bodega segun el DMS (se une con warehouses.dms_id; sin FK a proposito)'; COMMENT ON COLUMN "dms_vehicle_arrivals"."location_dms_code" IS 'Codigo de la ubicacion segun el DMS (sin FK a proposito)'; COMMENT ON COLUMN "dms_vehicle_arrivals"."payload_hash" IS 'Huella de los datos normalizados; si cambia, el DMS modifico algo'; COMMENT ON COLUMN "dms_vehicle_arrivals"."status" IS 'pending, needs_review, registered o discarded'; COMMENT ON COLUMN "dms_vehicle_arrivals"."review_reason" IS 'Motivo por el que esta en needs_review; nulo en los demas estados'; COMMENT ON COLUMN "dms_vehicle_arrivals"."last_seen_at" IS 'Ultima vez que el DMS mostro este vehiculo (la vista solo trae el mes en curso: no verlo no significa que salio)'`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_1b16c3df0105b8cef4ca062b9d" ON "dms_vehicle_arrivals"  ("vin") `);
        await queryRunner.query(`CREATE INDEX "IDX_c772dd72c6b3ac8f02a34952e7" ON "dms_vehicle_arrivals"  ("status", "created_at") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_c772dd72c6b3ac8f02a34952e7"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_1b16c3df0105b8cef4ca062b9d"`);
        await queryRunner.query(`DROP TABLE "dms_vehicle_arrivals"`);
    }

}
