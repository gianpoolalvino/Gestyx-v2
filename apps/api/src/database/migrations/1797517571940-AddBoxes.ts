import { MigrationInterface, QueryRunner } from "typeorm";

export class AddBoxes1797517571940 implements MigrationInterface {
    name = 'AddBoxes1797517571940'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "boxes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "location_id" uuid NOT NULL, "name" character varying NOT NULL, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "PK_749574b01e0038dae8464fcb445" PRIMARY KEY ("id")); COMMENT ON COLUMN "boxes"."location_id" IS 'Ubicacion a la que pertenece el box'; COMMENT ON COLUMN "boxes"."name" IS 'Nombre del box (unico dentro de su ubicacion)'; COMMENT ON COLUMN "boxes"."is_active" IS 'Indica si el box esta activo o no'`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_65ada3809d19b161a04d12a82e" ON "boxes"  ("location_id", "name") `);
        await queryRunner.query(`ALTER TABLE "vehicles" ADD "box_id" uuid`);
        await queryRunner.query(`COMMENT ON COLUMN "vehicles"."box_id" IS 'Box (dentro de la ubicacion) donde esta el vehiculo; se asigna en Gestyx'`);
        await queryRunner.query(`ALTER TABLE "boxes" ADD CONSTRAINT "FK_4d1ff1d23511defbd5137a8ecf0" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "vehicles" ADD CONSTRAINT "FK_78737880cbbc91527c5ae6c55e5" FOREIGN KEY ("box_id") REFERENCES "boxes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "vehicles" DROP CONSTRAINT "FK_78737880cbbc91527c5ae6c55e5"`);
        await queryRunner.query(`ALTER TABLE "boxes" DROP CONSTRAINT "FK_4d1ff1d23511defbd5137a8ecf0"`);
        await queryRunner.query(`COMMENT ON COLUMN "vehicles"."box_id" IS 'Box (dentro de la ubicacion) donde esta el vehiculo; se asigna en Gestyx'`);
        await queryRunner.query(`ALTER TABLE "vehicles" DROP COLUMN "box_id"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_65ada3809d19b161a04d12a82e"`);
        await queryRunner.query(`DROP TABLE "boxes"`);
    }

}
