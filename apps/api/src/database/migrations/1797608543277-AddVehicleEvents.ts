import { MigrationInterface, QueryRunner } from "typeorm";

export class AddVehicleEvents1797608543277 implements MigrationInterface {
    name = 'AddVehicleEvents1797608543277'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "vehicle_events" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "vehicle_id" uuid NOT NULL, "type" character varying NOT NULL, "occurred_at" TIMESTAMP WITH TIME ZONE NOT NULL, "actor_email" character varying, "from_location_id" uuid, "to_location_id" uuid, "from_box_id" uuid, "to_box_id" uuid, "reception_id" uuid, "notes" text, CONSTRAINT "CHK_vehicle_events_received_has_reception" CHECK (("type" = 'received') = ("reception_id" IS NOT NULL)), CONSTRAINT "CHK_vehicle_events_type" CHECK ("type" IN ('received', 'box_changed')), CONSTRAINT "PK_49b6940551020a9a5cdcec28673" PRIMARY KEY ("id")); COMMENT ON COLUMN "vehicle_events"."vehicle_id" IS 'Vehiculo al que le paso esto'; COMMENT ON COLUMN "vehicle_events"."type" IS 'Que paso: received (se recibio del buzon), box_changed (se asigno o quito el box)'; COMMENT ON COLUMN "vehicle_events"."occurred_at" IS 'Cuando ocurrio'; COMMENT ON COLUMN "vehicle_events"."actor_email" IS 'Quien lo hizo (correo del login con Google); nulo mientras no exista el login'; COMMENT ON COLUMN "vehicle_events"."from_location_id" IS 'Ubicacion de la que salio (movimientos)'; COMMENT ON COLUMN "vehicle_events"."to_location_id" IS 'Ubicacion a la que llego'; COMMENT ON COLUMN "vehicle_events"."from_box_id" IS 'Box del que salio'; COMMENT ON COLUMN "vehicle_events"."to_box_id" IS 'Box al que llego'; COMMENT ON COLUMN "vehicle_events"."reception_id" IS 'Solo en received: la recepcion que lo origino'; COMMENT ON COLUMN "vehicle_events"."notes" IS 'Observaciones'`);
        await queryRunner.query(`CREATE INDEX "IDX_779e2566a129292a56214eaceb" ON "vehicle_events"  ("vehicle_id", "occurred_at") `);
        await queryRunner.query(`ALTER TABLE "vehicle_events" ADD CONSTRAINT "FK_6fea664e4f14f4c3b79d5ff3801" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "vehicle_events" ADD CONSTRAINT "FK_ea43662fe2c5f6f6d416da798b4" FOREIGN KEY ("from_location_id") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "vehicle_events" ADD CONSTRAINT "FK_bac91dda10690b6708e8603efb2" FOREIGN KEY ("to_location_id") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "vehicle_events" ADD CONSTRAINT "FK_173b637da94a9f3a5c05a390c46" FOREIGN KEY ("from_box_id") REFERENCES "boxes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "vehicle_events" ADD CONSTRAINT "FK_a776c32539323ad5662b6fc0632" FOREIGN KEY ("to_box_id") REFERENCES "boxes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "vehicle_events" ADD CONSTRAINT "FK_fde9ba9f31b1eb4c0640cf4a451" FOREIGN KEY ("reception_id") REFERENCES "vehicle_receptions"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        // El diario es solo de agregar: la base rechaza editar o borrar un evento (y vaciar la tabla).
        await queryRunner.query(`CREATE FUNCTION "vehicle_events_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'vehicle_events es solo de agregar: no se puede % un evento', TG_OP; END; $$`);
        await queryRunner.query(`CREATE TRIGGER "TRG_vehicle_events_no_update_delete" BEFORE UPDATE OR DELETE ON "vehicle_events" FOR EACH ROW EXECUTE FUNCTION "vehicle_events_append_only"()`);
        await queryRunner.query(`CREATE TRIGGER "TRG_vehicle_events_no_truncate" BEFORE TRUNCATE ON "vehicle_events" FOR EACH STATEMENT EXECUTE FUNCTION "vehicle_events_append_only"()`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "vehicle_events" DROP CONSTRAINT "FK_fde9ba9f31b1eb4c0640cf4a451"`);
        await queryRunner.query(`ALTER TABLE "vehicle_events" DROP CONSTRAINT "FK_a776c32539323ad5662b6fc0632"`);
        await queryRunner.query(`ALTER TABLE "vehicle_events" DROP CONSTRAINT "FK_173b637da94a9f3a5c05a390c46"`);
        await queryRunner.query(`ALTER TABLE "vehicle_events" DROP CONSTRAINT "FK_bac91dda10690b6708e8603efb2"`);
        await queryRunner.query(`ALTER TABLE "vehicle_events" DROP CONSTRAINT "FK_ea43662fe2c5f6f6d416da798b4"`);
        await queryRunner.query(`ALTER TABLE "vehicle_events" DROP CONSTRAINT "FK_6fea664e4f14f4c3b79d5ff3801"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_779e2566a129292a56214eaceb"`);
        await queryRunner.query(`DROP TABLE "vehicle_events"`);
        await queryRunner.query(`DROP FUNCTION "vehicle_events_append_only"()`);
    }

}
