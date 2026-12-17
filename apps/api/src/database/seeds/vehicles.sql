-- Seed de PRUEBA: 10 vehiculos inventados para desarrollo.
-- Los VIN empiezan con "SEED" para reconocerlos y borrarlos facil:
--   DELETE FROM vehicles WHERE vin LIKE 'SEED%';
-- Es repetible: si el VIN ya existe, no lo duplica.
-- Requiere que las bodegas y ubicaciones ya esten sincronizadas
-- (npm run sync:catalogs); cada vehiculo se pone en una ubicacion activa real.

WITH ubicaciones AS (
  SELECT l.id AS location_id, l.warehouse_id,
         row_number() OVER (ORDER BY l.created_at, l.dms_code) AS n
  FROM locations l
  WHERE l.is_active
),
datos (n, vin, engine_number, plate, brand_code, brand, model_code, model, model_year, mileage, color_code, color) AS (
  VALUES
    (1,  'SEED00000000001', 'MTR0000001', 'ABC-101', 'TOY', 'Toyota',  'HLX', 'Hilux 4x4',    2024,   12, 'BLA', 'Blanco'),
    (2,  'SEED00000000002', 'MTR0000002', 'ABC-102', 'TOY', 'Toyota',  'COR', 'Corolla',      2023, 8500, 'GRI', 'Gris'),
    (3,  'SEED00000000003', 'MTR0000003', 'ABC-103', 'TOY', 'Toyota',  'RAV', 'RAV4',         2024,    5, 'NEG', 'Negro'),
    (4,  'SEED00000000004', 'MTR0000004', 'DEF-201', 'HYU', 'Hyundai', 'TUC', 'Tucson',       2023, 3200, 'ROJ', 'Rojo'),
    (5,  'SEED00000000005', 'MTR0000005', 'DEF-202', 'HYU', 'Hyundai', 'ACC', 'Accent',       2022,15000, 'PLA', 'Plata'),
    (6,  'SEED00000000006', 'MTR0000006', 'GHI-301', 'KIA', 'Kia',     'SPO', 'Sportage',     2024,   20, 'AZU', 'Azul'),
    (7,  'SEED00000000007', 'MTR0000007', 'GHI-302', 'KIA', 'Kia',     'RIO', 'Rio',          2023, 9800, 'BLA', 'Blanco'),
    (8,  'SEED00000000008', 'MTR0000008', 'JKL-401', 'NIS', 'Nissan',  'FRO', 'Frontier',     2024,   10, 'GRI', 'Gris'),
    (9,  'SEED00000000009', 'MTR0000009', 'JKL-402', 'NIS', 'Nissan',  'KIC', 'Kicks',        2022,22000, 'NEG', 'Negro'),
    (10, 'SEED00000000010', 'MTR0000010', 'MNO-501', 'CHE', 'Chevrolet','TRA','Tracker',      2023, 4100, 'ROJ', 'Rojo')
)
INSERT INTO vehicles (
  vin, engine_number, plate, brand_code, brand, model_code, model, model_year,
  mileage, color_code, color, warehouse_id, location_id, synced_at
)
SELECT d.vin, d.engine_number, d.plate, d.brand_code, d.brand, d.model_code, d.model, d.model_year,
       d.mileage, d.color_code, d.color, u.warehouse_id, u.location_id, now()
FROM datos d
JOIN ubicaciones u ON u.n = d.n
ON CONFLICT (vin) DO NOTHING;
