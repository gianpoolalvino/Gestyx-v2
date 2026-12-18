import { MigrationInterface, QueryRunner } from "typeorm";

export class AddVehicleTransfers1797629935751 implements MigrationInterface {
    name = 'AddVehicleTransfers1797629935751'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "vehicle_transfers" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "vehicle_id" uuid NOT NULL, "from_location_id" uuid NOT NULL, "from_box_id" uuid, "to_location_id" uuid NOT NULL, "to_box_id" uuid, "status" character varying NOT NULL DEFAULT 'in_transit', "sent_at" TIMESTAMP WITH TIME ZONE NOT NULL, "sent_by_email" character varying, "received_at" TIMESTAMP WITH TIME ZONE, "received_by_email" character varying, "carrier" character varying, "driver" character varying, "truck_plate" character varying, "notes" text, "receive_notes" text, CONSTRAINT "CHK_vehicle_transfers_different_locations" CHECK ("from_location_id" <> "to_location_id"), CONSTRAINT "CHK_vehicle_transfers_received_at" CHECK (("status" = 'received') = ("received_at" IS NOT NULL)), CONSTRAINT "CHK_vehicle_transfers_status" CHECK ("status" IN ('in_transit', 'received', 'superseded')), CONSTRAINT "PK_adeebec3af50e0df1a95f4a449e" PRIMARY KEY ("id")); COMMENT ON COLUMN "vehicle_transfers"."vehicle_id" IS 'Vehiculo que se traslada'; COMMENT ON COLUMN "vehicle_transfers"."from_location_id" IS 'Ubicacion de la que sale'; COMMENT ON COLUMN "vehicle_transfers"."from_box_id" IS 'Box del que sale (si tenia)'; COMMENT ON COLUMN "vehicle_transfers"."to_location_id" IS 'Ubicacion a la que va (debe ser de la misma bodega que el vehiculo)'; COMMENT ON COLUMN "vehicle_transfers"."to_box_id" IS 'Box de destino (opcional; debe ser de la ubicacion destino)'; COMMENT ON COLUMN "vehicle_transfers"."status" IS 'in_transit: enviado, falta que el destino confirme; received: confirmado; superseded: el vehiculo se volvio a trasladar antes de confirmarse'; COMMENT ON COLUMN "vehicle_transfers"."sent_at" IS 'Cuando se envio'; COMMENT ON COLUMN "vehicle_transfers"."sent_by_email" IS 'Quien lo envio (correo del login con Google); nulo mientras no exista el login'; COMMENT ON COLUMN "vehicle_transfers"."received_at" IS 'Cuando el destino confirmo la recepcion'; COMMENT ON COLUMN "vehicle_transfers"."received_by_email" IS 'Quien confirmo la recepcion'; COMMENT ON COLUMN "vehicle_transfers"."carrier" IS 'Transportista (texto libre)'; COMMENT ON COLUMN "vehicle_transfers"."driver" IS 'Conductor (texto libre)'; COMMENT ON COLUMN "vehicle_transfers"."truck_plate" IS 'Placa del vehiculo que lo transporta'; COMMENT ON COLUMN "vehicle_transfers"."notes" IS 'Observaciones al enviar'; COMMENT ON COLUMN "vehicle_transfers"."receive_notes" IS 'Observaciones al recibir'`);
        await queryRunner.query(`CREATE INDEX "IDX_9fed2fac9be8ac2693b00f680c" ON "vehicle_transfers"  ("vehicle_id") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_vehicle_transfers_one_in_transit" ON "vehicle_transfers"  ("vehicle_id") WHERE "status" = 'in_transit'`);
        await queryRunner.query(`CREATE INDEX "IDX_badeb13273417db11bf8193d90" ON "vehicle_transfers"  ("status", "sent_at") `);
        await queryRunner.query(`ALTER TABLE "vehicle_events" ADD "transfer_id" uuid`);
        await queryRunner.query(`COMMENT ON COLUMN "vehicle_events"."transfer_id" IS 'Solo en transfer_sent y transfer_received: el traslado que lo origino'`);
        await queryRunner.query(`COMMENT ON COLUMN "vehicle_events"."type" IS 'Que paso: received (se recibio del buzon), box_changed (se asigno o quito el box), reception_edited (se corrigieron datos de la recepcion; en notes, que se corrigio), transfer_sent (se envio a otra ubicacion), transfer_received (el destino confirmo la recepcion)'`);
        // TypeORM no actualiza un CHECK que ya existe: se cambia a mano para admitir los dos tipos nuevos
        await queryRunner.query(`ALTER TABLE "vehicle_events" DROP CONSTRAINT "CHK_vehicle_events_type"`);
        await queryRunner.query(`ALTER TABLE "vehicle_events" ADD CONSTRAINT "CHK_vehicle_events_type" CHECK ("type" IN ('received', 'box_changed', 'reception_edited', 'transfer_sent', 'transfer_received'))`);
        await queryRunner.query(`ALTER TABLE "vehicle_events" ADD CONSTRAINT "CHK_vehicle_events_transfer_has_transfer" CHECK (("type" IN ('transfer_sent', 'transfer_received')) = ("transfer_id" IS NOT NULL))`);
        await queryRunner.query(`ALTER TABLE "vehicle_transfers" ADD CONSTRAINT "FK_9fed2fac9be8ac2693b00f680c8" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "vehicle_transfers" ADD CONSTRAINT "FK_efc08a728d729b609c009fe4720" FOREIGN KEY ("from_location_id") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "vehicle_transfers" ADD CONSTRAINT "FK_3366e8125162e0e3cd9cd2ef0fc" FOREIGN KEY ("from_box_id") REFERENCES "boxes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "vehicle_transfers" ADD CONSTRAINT "FK_7d9e624ef10929c489f7ef9ad56" FOREIGN KEY ("to_location_id") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "vehicle_transfers" ADD CONSTRAINT "FK_257d3ef13c5a666571f225cd68e" FOREIGN KEY ("to_box_id") REFERENCES "boxes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "vehicle_events" ADD CONSTRAINT "FK_9fdbf6b59f32a517cc46982ffe9" FOREIGN KEY ("transfer_id") REFERENCES "vehicle_transfers"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "vehicle_events" DROP CONSTRAINT "FK_9fdbf6b59f32a517cc46982ffe9"`);
        await queryRunner.query(`ALTER TABLE "vehicle_transfers" DROP CONSTRAINT "FK_257d3ef13c5a666571f225cd68e"`);
        await queryRunner.query(`ALTER TABLE "vehicle_transfers" DROP CONSTRAINT "FK_7d9e624ef10929c489f7ef9ad56"`);
        await queryRunner.query(`ALTER TABLE "vehicle_transfers" DROP CONSTRAINT "FK_3366e8125162e0e3cd9cd2ef0fc"`);
        await queryRunner.query(`ALTER TABLE "vehicle_transfers" DROP CONSTRAINT "FK_efc08a728d729b609c009fe4720"`);
        await queryRunner.query(`ALTER TABLE "vehicle_transfers" DROP CONSTRAINT "FK_9fed2fac9be8ac2693b00f680c8"`);
        await queryRunner.query(`ALTER TABLE "vehicle_events" DROP CONSTRAINT "CHK_vehicle_events_transfer_has_transfer"`);
        await queryRunner.query(`ALTER TABLE "vehicle_events" DROP CONSTRAINT "CHK_vehicle_events_type"`);
        await queryRunner.query(`ALTER TABLE "vehicle_events" ADD CONSTRAINT "CHK_vehicle_events_type" CHECK ("type" IN ('received', 'box_changed', 'reception_edited'))`);
        await queryRunner.query(`COMMENT ON COLUMN "vehicle_events"."type" IS 'Que paso: received (se recibio del buzon), box_changed (se asigno o quito el box), reception_edited (se corrigieron datos de la recepcion; en notes, que se corrigio)'`);
        await queryRunner.query(`COMMENT ON COLUMN "vehicle_events"."transfer_id" IS 'Solo en transfer_sent y transfer_received: el traslado que lo origino'`);
        await queryRunner.query(`ALTER TABLE "vehicle_events" DROP COLUMN "transfer_id"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_badeb13273417db11bf8193d90"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_vehicle_transfers_one_in_transit"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_9fed2fac9be8ac2693b00f680c"`);
        await queryRunner.query(`DROP TABLE "vehicle_transfers"`);
    }

}
