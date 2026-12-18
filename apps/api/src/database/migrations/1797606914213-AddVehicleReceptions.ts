import { MigrationInterface, QueryRunner } from "typeorm";

export class AddVehicleReceptions1797606914213 implements MigrationInterface {
    name = 'AddVehicleReceptions1797606914213'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "vehicle_receptions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "arrival_id" uuid NOT NULL, "vehicle_id" uuid NOT NULL, "location_id" uuid NOT NULL, "box_id" uuid, "mileage" integer, "received_by_email" character varying, "received_at" TIMESTAMP WITH TIME ZONE NOT NULL, "notes" text, CONSTRAINT "PK_84125963e5781c654c986a9bcaa" PRIMARY KEY ("id")); COMMENT ON COLUMN "vehicle_receptions"."arrival_id" IS 'Arrival del buzon del que sale esta recepcion (unico: se recibe una sola vez)'; COMMENT ON COLUMN "vehicle_receptions"."vehicle_id" IS 'Vehiculo creado al registrar la recepcion'; COMMENT ON COLUMN "vehicle_receptions"."location_id" IS 'Ubicacion donde se dejo el vehiculo (debe ser de la bodega del vehiculo)'; COMMENT ON COLUMN "vehicle_receptions"."box_id" IS 'Box donde se dejo el vehiculo (debe ser de la ubicacion); opcional'; COMMENT ON COLUMN "vehicle_receptions"."mileage" IS 'Kilometraje al recibirlo'; COMMENT ON COLUMN "vehicle_receptions"."received_by_email" IS 'Quien lo recibio (correo del login con Google); nulo mientras no exista el login'; COMMENT ON COLUMN "vehicle_receptions"."received_at" IS 'Cuando se recibio'; COMMENT ON COLUMN "vehicle_receptions"."notes" IS 'Observaciones'`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_2375e2f27042888c270df939fa" ON "vehicle_receptions"  ("arrival_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_ab4ec0b5b57bfc9839a60df881" ON "vehicle_receptions"  ("vehicle_id") `);
        await queryRunner.query(`ALTER TABLE "dms_vehicle_arrivals" ADD "vehicle_id" uuid`);
        await queryRunner.query(`COMMENT ON COLUMN "dms_vehicle_arrivals"."vehicle_id" IS 'Vehiculo creado al recibir este arrival; nulo mientras no este registrado'`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_f6e64eec56c6ecf7aa763f503f" ON "dms_vehicle_arrivals"  ("vehicle_id") `);
        await queryRunner.query(`ALTER TABLE "dms_vehicle_arrivals" ADD CONSTRAINT "CHK_dms_vehicle_arrivals_registered_has_vehicle" CHECK (("status" = 'registered') = ("vehicle_id" IS NOT NULL))`);
        await queryRunner.query(`ALTER TABLE "dms_vehicle_arrivals" ADD CONSTRAINT "FK_f6e64eec56c6ecf7aa763f503f2" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "vehicle_receptions" ADD CONSTRAINT "FK_2375e2f27042888c270df939fa3" FOREIGN KEY ("arrival_id") REFERENCES "dms_vehicle_arrivals"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "vehicle_receptions" ADD CONSTRAINT "FK_ab4ec0b5b57bfc9839a60df8817" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "vehicle_receptions" ADD CONSTRAINT "FK_ace1985e4379f667b49aa84f0ff" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "vehicle_receptions" ADD CONSTRAINT "FK_bd0dad2ac62af1cbd20552e0405" FOREIGN KEY ("box_id") REFERENCES "boxes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "vehicle_receptions" DROP CONSTRAINT "FK_bd0dad2ac62af1cbd20552e0405"`);
        await queryRunner.query(`ALTER TABLE "vehicle_receptions" DROP CONSTRAINT "FK_ace1985e4379f667b49aa84f0ff"`);
        await queryRunner.query(`ALTER TABLE "vehicle_receptions" DROP CONSTRAINT "FK_ab4ec0b5b57bfc9839a60df8817"`);
        await queryRunner.query(`ALTER TABLE "vehicle_receptions" DROP CONSTRAINT "FK_2375e2f27042888c270df939fa3"`);
        await queryRunner.query(`ALTER TABLE "dms_vehicle_arrivals" DROP CONSTRAINT "FK_f6e64eec56c6ecf7aa763f503f2"`);
        await queryRunner.query(`ALTER TABLE "dms_vehicle_arrivals" DROP CONSTRAINT "CHK_dms_vehicle_arrivals_registered_has_vehicle"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_f6e64eec56c6ecf7aa763f503f"`);
        await queryRunner.query(`COMMENT ON COLUMN "dms_vehicle_arrivals"."vehicle_id" IS 'Vehiculo creado al recibir este arrival; nulo mientras no este registrado'`);
        await queryRunner.query(`ALTER TABLE "dms_vehicle_arrivals" DROP COLUMN "vehicle_id"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_ab4ec0b5b57bfc9839a60df881"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_2375e2f27042888c270df939fa"`);
        await queryRunner.query(`DROP TABLE "vehicle_receptions"`);
    }

}
