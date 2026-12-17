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

## Sincronización programada (cron)
La sincronización periódica **no pasa por la API web**: es un comando que arranca Nest sin servidor HTTP,
sincroniza una vez y termina (`apps/api/src/jobs/sync-catalogs.ts`): bodegas, luego ubicaciones y por último vehículos.

```bash
docker compose -f docker-compose.dev.yml exec -T api npm run sync:catalogs
```

- **Código de salida:** `0` = bien, `1` = falló. El cron (o Cloud Scheduler) lo usa para saber si hubo un problema.
- Cada ejecución queda en `sync_runs` con `triggered_by = scheduled` y en el log de la consola
  (`[SyncRunService]` y `[SyncJob]`).
- **Decisión (2026-12-03): en producción se programará con Cloud Scheduler + un Cloud Run Job** que ejecute este
  mismo comando; el DMS es alcanzable desde donde corra Gestyx. No se usa un cron dentro de la API (Cloud Run la
  apaga sin tráfico y con varias instancias se duplicaría). Para que el job funcione hay que compilar este
  archivo como segunda entrada del build (`node dist/apps/api/sync-catalogs.js`) en lugar de usar `ts-node`,
  y guardar las credenciales en Secret Manager. Un job que termina con código `1` se puede alertar desde
  Cloud Monitoring.
- **Programarlo** (la frecuencia está por decidir; entre 15 min y 1 h según lo hablado). En desarrollo, o como
  puente mientras no existe el despliegue, con el `cron` de un servidor Linux, por ejemplo cada 15 minutos:
  `*/15 * * * * cd /ruta/del/proyecto && docker compose -f docker-compose.dev.yml exec -T api npm run sync:catalogs`
  En Cloud Run, la opción es un Cloud Run Job disparado por Cloud Scheduler con este mismo comando.
- Para probar el fallo sin tocar el `.env`, cambiar la variable solo para ese proceso:
  `docker compose -f docker-compose.dev.yml exec -T -e DMS_PASSWORD=mala api npm run sync:catalogs`
  (debe salir con código `1` y dejar una fila `failed` con `error_kind = login`).
- **Limitaciones conocidas:**
  - Corre con `ts-node`, igual que las migraciones. Para producción habrá que decidir cómo empaquetarlo
    (compilar este archivo como segunda entrada o como una app aparte) cuando se defina el despliegue.
  - No impide que dos ejecuciones se solapen (por ejemplo, el cron y el botón a la vez). Con una sincronización
    de 0,2 s no es un problema hoy; se resolvería rechazando la ejecución si ya hay una fila `running` reciente.

## Alertas por fallos seguidos
Al terminar una sincronización con error, `SyncRunService` cuenta cuántas de las últimas ejecuciones del mismo
recurso (sin contar las que siguen `running`) **fallaron seguidas**. Al llegar al umbral escribe en el log:

```
ERROR [SyncRunService] ALERTA: la sincronización de warehouses lleva 3 ejecuciones seguidas fallando (última causa: login)
```

- **Umbral:** variable `SYNC_ALERT_THRESHOLD` (por defecto `3`). Un éxito reinicia la cuenta.
- **Mientras el problema siga**, cada fallo nuevo vuelve a escribir la línea (4.º, 5.º...). Cuando se conecte un
  canal real, conviene limitar el aviso (por ejemplo, uno por hora).
- Esa línea `ALERTA` es el texto que se convierte en un aviso: en producción, una alerta basada en logs de Cloud
  Logging (correo o Slack). **El canal todavía no está conectado**: hoy solo queda en el log.
- Probarlo sin tocar el `.env` (tres fallos seguidos y luego un éxito):
  `docker compose -f docker-compose.dev.yml exec -T -e DMS_PASSWORD=mala api npm run sync:catalogs`

## Problemas conocidos del entorno de desarrollo
- **La API no arranca con `Cannot find module 'mssql'`** (u otro paquete): el contenedor tiene su propio
  `node_modules` y quedó vacío o desactualizado. Con la API corriendo: `exec api npm ci`. Si el contenedor se
  detiene por el error y no se puede entrar con `exec`, instalar sobre sus mismos volúmenes:
  `docker run --rm --volumes-from gestyx-v2-api-1 -w /workspace gestyx-v2-api npm ci` y luego `up -d api`.
- **`relation "..." does not exist`**: la base está vacía (por ejemplo, se recreó su volumen). Ejecutar las
  migraciones: `docker compose -f docker-compose.dev.yml exec api npm run migration:run`. Las bodegas se
  vuelven a llenar con `npm run sync:catalogs`.
- **`EACCES` al compilar en tu PC** (`dist` o `.nx`): esas carpetas las crea el contenedor como `root`.
  `sudo chown -R $USER:$USER dist .nx`, o compilar dentro del contenedor.

## Pendiente
- Usuario de solo lectura para el DMS.
- Conectar la línea `ALERTA` a un canal (correo o Slack) y limitar la frecuencia del aviso.
- Cómo llega Cloud Run al servidor propio del DMS (VPN u otro camino de red).
- Mover los secretos a Secret Manager al desplegar.
