-- Seed de PRUEBA: 10 llegadas (arrivals) inventadas, como si vinieran de la vista del DMS.
-- Sirve para probar la pantalla "Ingreso de vehiculos" cuando la vista real esta vacia.
-- Los VIN empiezan con "SEED" para reconocerlos y borrarlos facil (ver abajo).
-- Miden 17 caracteres, salvo los casos 6 y 7 (18 y 16), hechos a proposito.
-- Es repetible: si el VIN ya existe, no lo duplica.
-- Requiere bodegas y ubicaciones ya sincronizadas (npm run sync:catalogs): la bodega y la
-- ubicacion de cada llegada se toman de las que existen en tu base, no se inventan.
--
-- Ejecutar:
--   docker exec -i gestyx-v2-db-1 psql -U gestyx -d gestyx < apps/api/src/database/seeds/arrivals.sql
-- (usuario y base: los valores DB_USER y DB_NAME de tu .env)
--
-- Borrar (primero lo que dependa de ellas; el diario de eventos no se puede borrar sin
-- desactivar su trigger, asi que si ya registraste alguna, mejor recrear la base):
--   DELETE FROM dms_vehicle_arrivals WHERE vin LIKE 'SEED%' AND status IN ('pending', 'needs_review');
--
-- Casos que cubre (columna "caso"):
--   1-2  normales con bodega y ubicacion           -> se registran sin problema
--   3    ubicacion con box (la que tenga uno)      -> prueba la cascada ubicacion -> box
--   4    sin placa ni motor                        -> campos vacios ("—") en la tarjeta
--   5    sin ubicacion en el DMS                   -> hay que elegirla a mano
--   6-7  VIN de 18 y de 16 caracteres              -> needs_review, se pueden registrar con aviso
--   8    sin codigo de marca                       -> el servidor lo rechaza (missing_brand_code)
--   9    sin bodega                                -> el servidor lo rechaza (arrival_without_warehouse)
--   10   bodega sin ubicaciones activas            -> no hay donde dejarlo (location_not_in_warehouse)

WITH ubicaciones AS (
  -- la n-esima ubicacion activa de cada bodega
  SELECT w.dms_id AS warehouse_dms_id, l.dms_code AS location_dms_code,
         row_number() OVER (PARTITION BY w.id ORDER BY l.dms_code) AS n
  FROM locations l
  JOIN warehouses w ON w.id = l.warehouse_id
  WHERE l.is_active
),
con_box AS (
  SELECT w.dms_id AS warehouse_dms_id, l.dms_code AS location_dms_code
  FROM boxes b
  JOIN locations l ON l.id = b.location_id
  JOIN warehouses w ON w.id = l.warehouse_id
  WHERE l.is_active
  ORDER BY b.created_at
  LIMIT 1
),
-- caso, vin, motor, placa, cod marca, marca, cod modelo, modelo, anio, km, cod color, color, bodega, n-esima ubicacion
datos (caso, vin, engine_number, plate, brand_code, brand, model_code, model, model_year, mileage, color_code, color, warehouse_dms_id, loc_n) AS (
  VALUES
    (1,  'SEEDCHEV000000001', 'MTR-S001', 'SDA-101', '28', 'CHEVROLET', 'GRV', 'GROOVE 1.5 PRIME MT',   2023, 9,    'RJ', 'ROJO METAL',    '1999', 1),
    (2,  'SEEDCHEV000000002', 'MTR-S002', 'SDA-102', '28', 'CHEVROLET', 'CLR', 'COLORADO 2.8 4X4',     2024, 15,   'GR', 'GRIS TIBURON',  '1000', 1),
    (3,  'SEEDMERC000000003',  'MTR-S003', 'SDA-103', '30', 'MERCEDES',  'C20', 'C 200 AVANTGARDE',     2025, 22,   'NE', 'NEGRO',         NULL,   NULL),
    (4,  'SEEDKIA0000000004',  NULL,       NULL,      '50', 'KIA',       'SPT', 'SPORTAGE 2.0 LX',      2026, 3,    'BL', 'BLANCO',        '5000', 2),
    (5,  'SEEDFORD000000005', 'MTR-S005', NULL,      '80', 'FORD',      'RNG', 'RANGER XLT 3.2',       2024, 40,   'AZ', 'AZUL',          '8000', NULL),
    (6,  'SEEDSUZU0000000006','MTR-S006', NULL,     '35', 'SUZUKI',    'SWF', 'SWIFT 1.2 GLX',        2025, 11,   'PL', 'PLATA',         '3000', 1),
    (7,  'SEEDJAC000000007',   'MTR-S007', NULL,      '60', 'JAC',       'JS4', 'JS4 1.5T',             2025, 6,    'BL', 'BLANCO',        '6000', 1),
    (8,  'SEEDNOBR000000008',  'MTR-S008', NULL,      NULL, NULL,        NULL,  NULL,                   NULL, NULL, NULL, NULL,            '1000', 2),
    (9,  'SEEDNOWH000000009', 'MTR-S009', NULL,      '28', 'CHEVROLET', 'SAI', 'SAIL 1.5 LS',          2022, 30,   'BL', 'BLANCO',        NULL,   NULL),
    (10, 'SEEDNOLO000000010', 'MTR-S010', NULL,      '28', 'CHEVROLET', 'SPK', 'SPARK GT 1.2',         2023, 18,   'RJ', 'ROJO',          '9999', 1)
),
resuelto AS (
  SELECT d.caso, d.vin, d.engine_number, d.plate, d.brand_code, d.brand, d.model_code, d.model,
         d.model_year, d.mileage, d.color_code, d.color,
         -- el caso 3 usa la ubicacion que tenga un box
         CASE WHEN d.caso = 3 THEN (SELECT warehouse_dms_id FROM con_box) ELSE d.warehouse_dms_id END AS warehouse_dms_id,
         CASE WHEN d.caso = 3 THEN (SELECT location_dms_code FROM con_box)
              ELSE (SELECT u.location_dms_code FROM ubicaciones u
                    WHERE u.warehouse_dms_id = d.warehouse_dms_id AND u.n = d.loc_n) END AS location_dms_code
  FROM datos d
)
INSERT INTO dms_vehicle_arrivals
  (vin, engine_number, plate, brand_code, brand, model_code, model, model_year, mileage,
   color_code, color, warehouse_dms_id, location_dms_code,
   payload_hash, status, review_reason, last_seen_at)
SELECT r.vin, r.engine_number, r.plate, r.brand_code, r.brand, r.model_code, r.model, r.model_year, r.mileage,
       r.color_code, r.color, r.warehouse_dms_id, r.location_dms_code,
       'seed-' || r.vin,
       -- la misma regla del servidor: un VIN que no mide 17 queda en revision
       CASE WHEN length(r.vin) <> 17 THEN 'needs_review' ELSE 'pending' END,
       CASE WHEN length(r.vin) <> 17 THEN 'invalid_vin_length' END,
       now()
FROM resuelto r
ORDER BY r.caso
ON CONFLICT (vin) DO NOTHING;
