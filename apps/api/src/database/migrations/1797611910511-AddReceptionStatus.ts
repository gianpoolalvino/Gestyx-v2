import { MigrationInterface, QueryRunner } from "typeorm";

export class AddReceptionStatus1797611910511 implements MigrationInterface {
    name = 'AddReceptionStatus1797611910511'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "vehicle_receptions" ADD "status" character varying NOT NULL DEFAULT 'in_progress'`);
        await queryRunner.query(`COMMENT ON COLUMN "vehicle_receptions"."status" IS 'in_progress: el registro de la tanda sigue abierto y el vehiculo esta oculto; completed: tanda cerrada'`);
        await queryRunner.query(`ALTER TABLE "vehicle_receptions" ADD "completed_at" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`COMMENT ON COLUMN "vehicle_receptions"."completed_at" IS 'Cuando se cerro la tanda; nulo mientras siga in_progress'`);
        await queryRunner.query(`CREATE INDEX "IDX_c5f1d31f72bc6b3d7b658cf15f" ON "vehicle_receptions"  ("status", "received_at") `);
        await queryRunner.query(`ALTER TABLE "vehicle_receptions" ADD CONSTRAINT "CHK_vehicle_receptions_completed_at" CHECK (("status" = 'completed') = ("completed_at" IS NOT NULL))`);
        await queryRunner.query(`ALTER TABLE "vehicle_receptions" ADD CONSTRAINT "CHK_vehicle_receptions_status" CHECK ("status" IN ('in_progress', 'completed'))`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "vehicle_receptions" DROP CONSTRAINT "CHK_vehicle_receptions_status"`);
        await queryRunner.query(`ALTER TABLE "vehicle_receptions" DROP CONSTRAINT "CHK_vehicle_receptions_completed_at"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_c5f1d31f72bc6b3d7b658cf15f"`);
        await queryRunner.query(`COMMENT ON COLUMN "vehicle_receptions"."completed_at" IS 'Cuando se cerro la tanda; nulo mientras siga in_progress'`);
        await queryRunner.query(`ALTER TABLE "vehicle_receptions" DROP COLUMN "completed_at"`);
        await queryRunner.query(`COMMENT ON COLUMN "vehicle_receptions"."status" IS 'in_progress: el registro de la tanda sigue abierto y el vehiculo esta oculto; completed: tanda cerrada'`);
        await queryRunner.query(`ALTER TABLE "vehicle_receptions" DROP COLUMN "status"`);
    }

}
