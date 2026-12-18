import { MigrationInterface, QueryRunner } from "typeorm";

export class AddRequestTypes1797631205590 implements MigrationInterface {
    name = 'AddRequestTypes1797631205590'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "request_types" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "code" character varying NOT NULL, "name" character varying NOT NULL, "due_days" smallint NOT NULL, "first_alert_days" smallint NOT NULL, "final_alert_days" smallint NOT NULL, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "CHK_request_types_alerts" CHECK ("first_alert_days" >= 0 AND "first_alert_days" <= "final_alert_days" AND "final_alert_days" <= "due_days"), CONSTRAINT "CHK_request_types_due_days" CHECK ("due_days" BETWEEN 1 AND 365), CONSTRAINT "PK_795c261c2ebf6beb3f417acd40b" PRIMARY KEY ("id")); COMMENT ON COLUMN "request_types"."code" IS 'Clave estable para el codigo (p. ej. delivery); no cambia aunque se renombre el tipo'; COMMENT ON COLUMN "request_types"."name" IS 'Nombre para mostrar (p. ej. Entrega)'; COMMENT ON COLUMN "request_types"."due_days" IS 'Dias que se tienen para atender la solicitud'; COMMENT ON COLUMN "request_types"."first_alert_days" IS 'A partir de que dia se avisa por primera vez que se esta atrasando'; COMMENT ON COLUMN "request_types"."final_alert_days" IS 'A partir de que dia se da el aviso final'; COMMENT ON COLUMN "request_types"."is_active" IS 'Si se puede usar en solicitudes nuevas; los inactivos se conservan por las solicitudes viejas'`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_78a714dd9cf2a799a79a3f338e" ON "request_types"  ("code") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_b40c6248bb3b9d0bd63986d2dc" ON "request_types"  ("name") `);

        // Los 8 tipos que ya existen en la base anterior (logistica_colombia), con sus mismos plazos en días: plazo, primer aviso, aviso final.
        await queryRunner.query(`INSERT INTO "request_types" ("code", "name", "due_days", "first_alert_days", "final_alert_days") VALUES
            ('delivery', 'Entrega', 5, 3, 4),
            ('exhibition', 'Exhibición', 3, 1, 2),
            ('marketing', 'Marketing', 2, 1, 1),
            ('bodywork', 'Carrocería', 3, 1, 2),
            ('armoring', 'Blindadora', 3, 1, 2),
            ('trade_in', 'Canje', 5, 2, 4),
            ('demo', 'Demo', 3, 1, 2),
            ('workshop', 'Taller', 3, 1, 2)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_b40c6248bb3b9d0bd63986d2dc"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_78a714dd9cf2a799a79a3f338e"`);
        await queryRunner.query(`DROP TABLE "request_types"`);
    }

}
