import { MigrationInterface, QueryRunner } from "typeorm";

export class AddReceptionEditedEvent1797620000000 implements MigrationInterface {
    name = 'AddReceptionEditedEvent1797620000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "vehicle_events" DROP CONSTRAINT "CHK_vehicle_events_type"`);
        await queryRunner.query(`ALTER TABLE "vehicle_events" ADD CONSTRAINT "CHK_vehicle_events_type" CHECK ("type" IN ('received', 'box_changed', 'reception_edited'))`);
        await queryRunner.query(`COMMENT ON COLUMN "vehicle_events"."type" IS 'Que paso: received (se recibio del buzon), box_changed (se asigno o quito el box), reception_edited (se corrigieron datos de la recepcion; en notes, que se corrigio)'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`COMMENT ON COLUMN "vehicle_events"."type" IS 'Que paso: received (se recibio del buzon), box_changed (se asigno o quito el box)'`);
        await queryRunner.query(`ALTER TABLE "vehicle_events" DROP CONSTRAINT "CHK_vehicle_events_type"`);
        await queryRunner.query(`ALTER TABLE "vehicle_events" ADD CONSTRAINT "CHK_vehicle_events_type" CHECK ("type" IN ('received', 'box_changed'))`);
    }

}
