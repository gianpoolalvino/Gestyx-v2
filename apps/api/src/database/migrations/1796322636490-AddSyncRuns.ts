import { MigrationInterface, QueryRunner } from "typeorm";

export class AddSyncRuns1796322636490 implements MigrationInterface {
    name = 'AddSyncRuns1796322636490'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "sync_runs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "resource" character varying NOT NULL, "triggered_by" character varying NOT NULL, "status" character varying NOT NULL, "started_at" TIMESTAMP WITH TIME ZONE NOT NULL, "finished_at" TIMESTAMP WITH TIME ZONE, "total" integer, "created" integer, "updated" integer, "error_kind" character varying, "error_message" text, CONSTRAINT "PK_adf13fff41a683b3b991fb90b11" PRIMARY KEY ("id")); COMMENT ON COLUMN "sync_runs"."resource" IS 'Qué se sincronizó (warehouses, ...)'; COMMENT ON COLUMN "sync_runs"."triggered_by" IS 'Quién la disparó: manual (botón) o scheduled (cron)'; COMMENT ON COLUMN "sync_runs"."status" IS 'running, success o failed'; COMMENT ON COLUMN "sync_runs"."started_at" IS 'Cuándo empezó'; COMMENT ON COLUMN "sync_runs"."finished_at" IS 'Cuándo terminó; nulo si sigue en curso'; COMMENT ON COLUMN "sync_runs"."total" IS 'Filas leídas del DMS'; COMMENT ON COLUMN "sync_runs"."created" IS 'Filas creadas en Gestyx'; COMMENT ON COLUMN "sync_runs"."updated" IS 'Filas actualizadas en Gestyx'; COMMENT ON COLUMN "sync_runs"."error_kind" IS 'connection, login, timeout o unknown'; COMMENT ON COLUMN "sync_runs"."error_message" IS 'Mensaje del error'`);
        await queryRunner.query(`CREATE INDEX "IDX_c9cd21b9844c74c35b3957be83" ON "sync_runs"  ("resource", "started_at") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_c9cd21b9844c74c35b3957be83"`);
        await queryRunner.query(`DROP TABLE "sync_runs"`);
    }

}
