import { MigrationInterface, QueryRunner } from "typeorm";

export class AddVehicleRequests1797633066339 implements MigrationInterface {
    name = 'AddVehicleRequests1797633066339'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "vehicle_requests" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "number" SERIAL NOT NULL, "request_type_id" uuid NOT NULL, "destination_location_id" uuid NOT NULL, "required_date" date NOT NULL, "comment" text, "status" character varying NOT NULL DEFAULT 'sent', "requested_by_email" character varying, CONSTRAINT "CHK_vehicle_requests_status" CHECK ("status" IN ('sent', 'received', 'processing', 'dispatched', 'delivered', 'rejected')), CONSTRAINT "PK_63d3db949caa651411638bd1cac" PRIMARY KEY ("id")); COMMENT ON COLUMN "vehicle_requests"."number" IS 'Numero correlativo que ve la persona (el id es un UUID)'; COMMENT ON COLUMN "vehicle_requests"."request_type_id" IS 'Tipo de solicitud (entrega, taller...); de el salen los plazos'; COMMENT ON COLUMN "vehicle_requests"."destination_location_id" IS 'Ubicacion a la que se piden los vehiculos'; COMMENT ON COLUMN "vehicle_requests"."required_date" IS 'Fecha en que se necesitan los vehiculos'; COMMENT ON COLUMN "vehicle_requests"."comment" IS 'Comentario de quien pide'; COMMENT ON COLUMN "vehicle_requests"."status" IS 'Sale de los vehiculos: el del que va mas atrasado entre los abiertos; delivered/rejected cuando todos terminaron'; COMMENT ON COLUMN "vehicle_requests"."requested_by_email" IS 'Quien la pidio (correo del login con Google); nulo mientras no exista el login'`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_8a0fc03443fd1d96f53d8e90eb" ON "vehicle_requests"  ("number") `);
        await queryRunner.query(`CREATE INDEX "IDX_7d8b3ff3585931d709c9f74456" ON "vehicle_requests"  ("destination_location_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_d648243fa5ba94eff4c9b0bc40" ON "vehicle_requests"  ("status", "created_at") `);
        await queryRunner.query(`CREATE TABLE "vehicle_request_items" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "request_id" uuid NOT NULL, "vehicle_id" uuid NOT NULL, "status" character varying NOT NULL DEFAULT 'sent', "reject_reason" text, "status_changed_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "CHK_vehicle_request_items_reject_reason" CHECK (("status" = 'rejected') = ("reject_reason" IS NOT NULL)), CONSTRAINT "CHK_vehicle_request_items_status" CHECK ("status" IN ('sent', 'received', 'processing', 'dispatched', 'delivered', 'rejected')), CONSTRAINT "PK_1027a7c2c755204c82673190b01" PRIMARY KEY ("id")); COMMENT ON COLUMN "vehicle_request_items"."request_id" IS 'Solicitud a la que pertenece'; COMMENT ON COLUMN "vehicle_request_items"."vehicle_id" IS 'Vehiculo pedido'; COMMENT ON COLUMN "vehicle_request_items"."status" IS 'sent, received, processing, dispatched, delivered o rejected'; COMMENT ON COLUMN "vehicle_request_items"."reject_reason" IS 'Motivo del rechazo; obligatorio si status = rejected'; COMMENT ON COLUMN "vehicle_request_items"."status_changed_at" IS 'Cuando cambio por ultima vez de estado'`);
        await queryRunner.query(`CREATE INDEX "IDX_e40fb8766771de8ef7f4833d9f" ON "vehicle_request_items"  ("request_id") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_vehicle_request_items_one_open" ON "vehicle_request_items"  ("vehicle_id") WHERE "status" NOT IN ('delivered', 'rejected')`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_1467d5e202ee1854317ca0fb9c" ON "vehicle_request_items"  ("request_id", "vehicle_id") `);
        await queryRunner.query(`CREATE TABLE "vehicle_request_events" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "request_id" uuid NOT NULL, "item_id" uuid, "type" character varying NOT NULL, "to_status" character varying NOT NULL, "actor_email" character varying, "notes" text, "occurred_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "CHK_vehicle_request_events_status" CHECK ("to_status" IN ('sent', 'received', 'processing', 'dispatched', 'delivered', 'rejected')), CONSTRAINT "CHK_vehicle_request_events_type" CHECK ("type" IN ('created', 'status_changed')), CONSTRAINT "PK_88610c14229a0fe295ce4daa94e" PRIMARY KEY ("id")); COMMENT ON COLUMN "vehicle_request_events"."request_id" IS 'Solicitud a la que pertenece'; COMMENT ON COLUMN "vehicle_request_events"."item_id" IS 'Vehiculo de la solicitud al que se refiere; nulo en created'; COMMENT ON COLUMN "vehicle_request_events"."type" IS 'created o status_changed'; COMMENT ON COLUMN "vehicle_request_events"."to_status" IS 'Estado al que paso (sent en created)'; COMMENT ON COLUMN "vehicle_request_events"."actor_email" IS 'Quien lo hizo; nulo mientras no exista el login'; COMMENT ON COLUMN "vehicle_request_events"."notes" IS 'Observaciones o motivo del rechazo'; COMMENT ON COLUMN "vehicle_request_events"."occurred_at" IS 'Cuando ocurrio'`);
        await queryRunner.query(`CREATE INDEX "IDX_aed2ce12f5270451f606b8758a" ON "vehicle_request_events"  ("request_id", "occurred_at") `);
        await queryRunner.query(`ALTER TABLE "vehicle_requests" ADD CONSTRAINT "FK_2ad4a30d810774505c11985ee37" FOREIGN KEY ("request_type_id") REFERENCES "request_types"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "vehicle_requests" ADD CONSTRAINT "FK_7d8b3ff3585931d709c9f74456d" FOREIGN KEY ("destination_location_id") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "vehicle_request_items" ADD CONSTRAINT "FK_e40fb8766771de8ef7f4833d9ff" FOREIGN KEY ("request_id") REFERENCES "vehicle_requests"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "vehicle_request_items" ADD CONSTRAINT "FK_60133a003e384a1a70589c2a148" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "vehicle_request_events" ADD CONSTRAINT "FK_81a6758d8f9302095733bbd4d84" FOREIGN KEY ("request_id") REFERENCES "vehicle_requests"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "vehicle_request_events" ADD CONSTRAINT "FK_4443b6c8f90daafe146138915ca" FOREIGN KEY ("item_id") REFERENCES "vehicle_request_items"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "vehicle_request_events" DROP CONSTRAINT "FK_4443b6c8f90daafe146138915ca"`);
        await queryRunner.query(`ALTER TABLE "vehicle_request_events" DROP CONSTRAINT "FK_81a6758d8f9302095733bbd4d84"`);
        await queryRunner.query(`ALTER TABLE "vehicle_request_items" DROP CONSTRAINT "FK_60133a003e384a1a70589c2a148"`);
        await queryRunner.query(`ALTER TABLE "vehicle_request_items" DROP CONSTRAINT "FK_e40fb8766771de8ef7f4833d9ff"`);
        await queryRunner.query(`ALTER TABLE "vehicle_requests" DROP CONSTRAINT "FK_7d8b3ff3585931d709c9f74456d"`);
        await queryRunner.query(`ALTER TABLE "vehicle_requests" DROP CONSTRAINT "FK_2ad4a30d810774505c11985ee37"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_aed2ce12f5270451f606b8758a"`);
        await queryRunner.query(`DROP TABLE "vehicle_request_events"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_1467d5e202ee1854317ca0fb9c"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_vehicle_request_items_one_open"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_e40fb8766771de8ef7f4833d9f"`);
        await queryRunner.query(`DROP TABLE "vehicle_request_items"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_d648243fa5ba94eff4c9b0bc40"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_7d8b3ff3585931d709c9f74456"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_8a0fc03443fd1d96f53d8e90eb"`);
        await queryRunner.query(`DROP TABLE "vehicle_requests"`);
    }

}
