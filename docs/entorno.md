# Entorno de desarrollo

> Última revisión: 2026-12-03

## Levantar el proyecto
Desde la raíz, con Docker:

```bash
cp .env.example .env          # solo la primera vez
docker compose -f docker-compose.dev.yml up -d --build
docker compose -f docker-compose.dev.yml ps                 # db, api y web deben estar "Up"
docker compose -f docker-compose.dev.yml logs --tail 30 api
```

- Web: <http://localhost:4300> · API: <http://localhost:3300/api> · Swagger: <http://localhost:3300/api/docs>
- Apagar: `docker compose -f docker-compose.dev.yml down` (los datos de la base se conservan en el volumen `pgdata`).
- El contenedor tiene su **propio** `node_modules`. Tras instalar paquetes en tu PC, ejecuta dentro del contenedor:
  `docker compose -f docker-compose.dev.yml exec api npm ci`.

## Variables de entorno (`.env`)
- El `.env` **no se sube a git**. El `.env.example` **sí** se sube.
- **Regla:** el `.env.example` solo lleva nombres de variables y valores de ejemplo falsos. Los valores reales
  (sobre todo los del DMS) viven únicamente en el `.env`. Nunca copiar el `.env` entero sobre el `.env.example`.
- **Regla:** Docker lee el `.env` solo **al crear** el contenedor. Si cambias el `.env`, hay que recrearlo:
  `docker compose -f docker-compose.dev.yml up -d --force-recreate api`. Un `restart` no basta.

| Variable | Para qué |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Base de datos de Gestyx (PostgreSQL) |
| `DMS_HOST`, `DMS_PORT`, `DMS_DATABASE`, `DMS_USER`, `DMS_PASSWORD` | Conexión al DMS (SQL Server) |
| `DMS_PROVIDER` | Qué adaptador de DMS se usa: `sqlserver` (el real) o `fake` (datos inventados). Si falta, se usa `fake` |
| `DMS_TRUST_SERVER_CERTIFICATE` | `true` acepta el certificado autofirmado del SQL Server. **Solo desarrollo**; en producción `false` con un certificado válido |

## Conexión al DMS
- **En desarrollo se usa siempre el entorno de pruebas del DMS**, nunca el de producción.
- Toda la comunicación con el DMS pasa por **una sola clase compartida**, `DmsClient`
  (`libs/shared/dms`, alias `@gestyx/api-dms`). Mantiene una conexión reutilizada y solo acepta consultas
  `SELECT`. Los adaptadores de cada dominio la usan y no abren conexiones propias.
- La protección de `SELECT` evita accidentes en el código, pero **no sustituye** a un usuario de base de datos
  con permisos de solo lectura.
- **Estado de seguridad (2026-12-03):** el usuario de desarrollo actual pertenece al rol `db_datawriter`, es decir,
  **puede escribir**. Pendiente: pedir un usuario con solo `db_datareader` para las lecturas. Para las futuras
  escrituras hacia el DMS (Gestyx → DMS) habrá un usuario aparte con permisos solo sobre lo estrictamente necesario.
- Probar la conexión sin tocar el código (no imprime la contraseña): ver el comando con `mssql` usado el
  2026-12-03; los errores típicos son `ESOCKET`/`ETIMEOUT` (red o puerto), `ELOGIN` (usuario o contraseña) y
  `EINSTLOOKUP` (el nombre del servidor no se resuelve).
- La API **no debe quedar expuesta a internet** mientras no exista autenticación: con el DMS conectado, el
  `GET /api/warehouses` mostraría datos reales y el `POST /api/warehouses/sync` dispararía consultas contra él.

## Pendiente
- Usuario de solo lectura para el DMS.
- Ejecutar la sincronización programada como **comando** (no a través del `POST`), con registro de cada ejecución
  y alertas por fallos seguidos.
- Cómo llega Cloud Run al servidor propio del DMS (VPN u otro camino de red).
- Mover los secretos a Secret Manager al desplegar.
