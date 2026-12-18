import { MigrationInterface, QueryRunner } from "typeorm";

export class AddReceptionChecklist1797615000000 implements MigrationInterface {
    name = 'AddReceptionChecklist1797615000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "vehicle_receptions" ADD "checklist" jsonb`);
        await queryRunner.query(`COMMENT ON COLUMN "vehicle_receptions"."checklist" IS 'Checklist de ingreso (JSON: version, items si/no, copias de llaves, otros accesorios); nulo si no se lleno'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`COMMENT ON COLUMN "vehicle_receptions"."checklist" IS 'Checklist de ingreso (JSON: version, items si/no, copias de llaves, otros accesorios); nulo si no se lleno'`);
        await queryRunner.query(`ALTER TABLE "vehicle_receptions" DROP COLUMN "checklist"`);
    }

}
