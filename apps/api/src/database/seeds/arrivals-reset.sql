-- Borra TODO lo que dejó el seed de arrivals (los VIN que empiezan con SEED) y lo registrado a partir de ellos.
-- Para empezar de nuevo:
--   docker exec -i gestyx-v2-db-1 psql -U gestyx -d gestyx -v ON_ERROR_STOP=1 < apps/api/src/database/seeds/arrivals-reset.sql
--   docker exec -i gestyx-v2-db-1 psql -U gestyx -d gestyx < apps/api/src/database/seeds/arrivals.sql
-- Solo toca filas SEED*; las guías que queden sin ninguna recepción también se borran.
BEGIN;
-- Los eventos del vehículo son de solo-agregar (un trigger lo impide): se desactiva ese seguro solo dentro de esta transacción.
ALTER TABLE vehicle_events DISABLE TRIGGER USER;
DELETE FROM vehicle_events WHERE vehicle_id IN (SELECT id FROM vehicles WHERE vin LIKE 'SEED%');
ALTER TABLE vehicle_events ENABLE TRIGGER USER;
DELETE FROM vehicle_receptions WHERE vehicle_id IN (SELECT id FROM vehicles WHERE vin LIKE 'SEED%');
DELETE FROM delivery_notes d WHERE NOT EXISTS (SELECT 1 FROM vehicle_receptions r WHERE r.delivery_note_id = d.id);
DELETE FROM dms_vehicle_arrivals WHERE vin LIKE 'SEED%';
DELETE FROM vehicles WHERE vin LIKE 'SEED%';
COMMIT;
