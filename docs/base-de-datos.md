# Base de datos de Gestyx

> Estado: borrador (se completa módulo a módulo). Última revisión: 2026-12-03
>
> Cómo leer este documento: lo que dice **confirmado** está decidido. Lo que dice **por confirmar** se asumió
> pero falta que alguien lo valide. Lo que no se sabe está en [Pendiente](#pendiente--no-sabemos-aún).

## Despliegues
- Gestyx se despliega **dos veces**: **Colombia** y **Perú**. Cada despliegue tiene su **propia base de datos**
  (PostgreSQL) y se conecta a **su propio DMS**.
- El código y las tablas son **los mismos** en ambos países. Lo que cambia es la configuración y el
  **adaptador del DMS** que se usa (variable de entorno `DMS_PROVIDER`). El país no se escribe en el dominio.
- Si en el futuro un mismo despliegue tuviera que leer de varios DMS a la vez, habría que añadir una columna
  `source` (de qué sistema viene cada fila). Hoy no hace falta.

## Convenciones
- Tablas y columnas en **inglés**, en **minúsculas** y las tablas en **plural** (`warehouses`, `locations`).
- Columnas con varias palabras en `snake_case` (`warehouse_id`). Booleanos con prefijo `is_` (`is_active`).
- Las columnas que **vienen del DMS** llevan el prefijo `dms_` (`dms_id`). Las tablas sincronizadas llevan
  además `synced_at`.
- Todas las tablas llevan `created_at` y `updated_at`.
- Lo que desaparece del DMS se **desactiva** (`is_active = false`), nunca se borra, porque otras tablas pueden
  apuntar a ello.
- **Nombres en el código vs. en la base de datos:** en TypeScript los campos van en `camelCase` (`dmsId`) y en
  la base de datos en `snake_case` (`dms_id`). Se conectan **de forma explícita en cada columna de la entidad**
  (`@Column({ name: 'dms_id' })`). Si el proyecto crece mucho, se puede pasar a una estrategia de nombres
  automática.
- Las migraciones de TypeORM son la única forma de cambiar las tablas. `synchronize` está **apagado**
  (`synchronize: false` en `apps/api/src/app/app.module.ts`). **Regla de equipo: ninguna migración se sube sin
  actualizar este documento.** Cómo se usan: ver [Migraciones](#migraciones).
- **Entidad base:** todas las entidades heredan de `GestyxBaseEntity` (`libs/shared/api`), que aporta `id` (uuid),
  `created_at` y `updated_at` (ambas `timestamptz`). Una entidad nueva solo declara sus columnas propias.
- **Fechas:** siempre `timestamptz`. Postgres guarda el instante en UTC y la zona se aplica al mostrarlo, así que
  funciona igual en Colombia, Perú o cualquier país nuevo.

## Origen de los datos
- El **DMS** (SQL Server 2019, servidor propio de la empresa) es la **fuente de verdad** de las bodegas.
- Tabla de origen: `bodegas`. Su clave es la columna `bodega` (numérica).
- **Gestyx no crea ni edita bodegas**: solo las lee y las sincroniza.
- Sincronización DMS → Gestyx: una consulta programada más un botón "Sincronizar ahora". No se usan triggers
  en el DMS. La tabla del DMS **no tiene fecha de modificación**, así que se compara el contenido.
- **Nunca se escribe en las tablas del ERP.**
- **Seguridad:** Gestyx no se conecta al DMS real hasta que exista autenticación. El acceso al DMS será con un
  usuario de **solo lectura**, con la contraseña en Secret Manager (no en el código ni en `.env`).

## Diagrama
Archivo editable: [`database.dbml`](database.dbml). Se pega en <https://dbdiagram.io> para verlo dibujado.

## Tablas

### warehouses (bodegas)
Bodegas de vehículos sincronizadas desde el DMS.

| Columna | Tipo | Significado | Quién manda | Estado |
|---|---|---|---|---|
| `id` | uuid | Clave propia de Gestyx | Gestyx | confirmado |
| `dms_id` | varchar | Código de la bodega en el DMS (columna `bodega`) | DMS | confirmado |
| `name` | varchar | Nombre (columna `descripcion` del DMS) | DMS | confirmado |
| `is_active` | boolean | Si está vigente en Gestyx. Por defecto `true` | Gestyx | confirmado |
| `synced_at` | timestamptz | Última sincronización con el DMS | Gestyx | confirmado |
| `created_at` | timestamptz | Fecha de creación de la fila | Gestyx | confirmado |
| `updated_at` | timestamptz | Fecha de última modificación | Gestyx | confirmado |

Reglas:
- `dms_id` es **único** y se guarda como **texto**, aunque en el DMS `bodega` sea un número.
- La tabla del DMS también tiene una columna `id`: **no se usa**. La clave es `bodega`.
- Solo se sincronizan las bodegas con `es_bod_vehiculos = 1` (confirmado). El filtro vive en el adaptador del
  DMS, no en el dominio.
- `inactiva` en el DMS no se usa (siempre vale 0), por eso `is_active` **no depende de ella**.
- `es_bodega_obsoleta` del DMS **no se usa** por ahora (no se sabe qué significa).

Cómo se lee (solo lectura, `libs/inventory/api`):
- Entidad `WarehouseEntity` → el mapper `toWarehouse` la convierte en el contrato `Warehouse`
  (`libs/inventory/contracts`): `dms_id` pasa a `dmsId` y las fechas a texto ISO.
- `GET /api/warehouses` lista las bodegas ordenadas por nombre.
- `GET /api/warehouses/:id` devuelve una (`400` si el id no es un UUID, `404` si no existe).
- No hay `PUT`/`DELETE`, y no se crean bodegas a mano: solo entran por la sincronización.

Cómo se sincroniza (`libs/inventory/api`):
- **Puerto** `WarehouseSource` (`warehouse-source.ts`): dice "dame las bodegas" con `fetchWarehouses()` y devuelve
  `DmsWarehouse` (`dmsId`, `name`), ya con los nombres de Gestyx. El dominio no conoce SQL Server.
  `WarehouseSource` es a la vez la interfaz y el token de inyección de Nest.
- **Adaptadores** (hay dos, y se elige uno con la variable `DMS_PROVIDER`):
  - `SqlServerWarehouseSource` (`DMS_PROVIDER=sqlserver`): lee del DMS con `DmsClient` la consulta
    `SELECT bodega, descripcion FROM bodegas WHERE es_bod_vehiculos = 1`. Es la **capa anticorrupción**: los
    nombres del DMS (`bodega`, `descripcion`) solo aparecen en esta clase. Convierte `bodega` a texto (`dmsId`) y
    aplica `trim()` a `descripcion`.
  - `FakeWarehouseSource` (`DMS_PROVIDER=fake`, o variable ausente): devuelve 3 bodegas inventadas, para
    desarrollar y probar sin tocar el DMS. **Es el valor por defecto**: si falta la variable no se consulta el DMS.
  - La elección se hace en `api-inventory.module.ts`, en el único sitio donde se decide qué adaptador se usa.
    Para otro país o ERP se añade otro adaptador y otro valor de `DMS_PROVIDER`.
- **Caso de uso** `WarehouseSyncService.sync()`: pide las bodegas al puerto y hace *upsert* por `dms_id`.
  Si existe, actualiza `name` y `synced_at`; si no, la crea con `is_active = true`. **Nunca modifica
  `is_active`** de una bodega existente (lo maneja Gestyx). Devuelve `WarehouseSyncResult`
  (`total`, `created`, `updated`).
- `POST /api/warehouses/sync` dispara la sincronización (`triggered_by = manual`). Es repetible: sincronizar dos
  veces no duplica filas. Si falla por el DMS responde **502** con `{ message, kind }` (`login`, `connection` o
  `timeout`); **no devuelve el mensaje original**, que puede incluir nombres de servidor o usuario (ese queda en
  el log y en `sync_runs.error_message`). Un error de otro tipo responde 500.
  **Hoy no está protegido.** Con `DMS_PROVIDER=sqlserver` dispara consultas contra el DMS, así que la API no
  debe estar accesible desde internet hasta que exista autenticación. La sincronización programada se ejecutará
  como comando y no a través de este endpoint, que quedará solo para el botón de la pantalla, ya protegido.
- La **conexión** al DMS es única y compartida: `DmsClient` en `libs/shared/dms` (`@gestyx/api-dms`).
  Cada dominio tendrá su propio adaptador con su SQL, que usa esa conexión. Así la conexión no se repite y
  `dms` no depende de los dominios. Detalles y variables de entorno en [entorno.md](entorno.md).
- Verificado en el DMS de pruebas (2026-12-03): la tabla `bodegas` tiene las columnas `bodega`, `descripcion` y
  `es_bod_vehiculos`, con 22 bodegas de vehículos. La sincronización real ya funciona con el DMS de pruebas:
  `POST /api/warehouses/sync` devuelve `{ total: 22, created: 22, updated: 0 }` la primera vez y
  `{ total: 22, created: 0, updated: 22 }` las siguientes.
- Las bodegas que desaparezcan del DMS **no se desactivan** todavía (el upsert no borra ni desactiva).

### sync_runs (ejecuciones de sincronización)
Cuaderno de la sincronización: **una fila por cada ejecución**, de cualquier tabla sincronizada con el DMS. Sirve
para saber cuándo funcionó la última vez y para contar fallos seguidos (alertas). Vive en `libs/shared/dms`
(`SyncRunEntity`).

| Columna | Tipo | Significado | Quién manda | Estado |
|---|---|---|---|---|
| `id` | uuid | Clave propia de Gestyx | Gestyx | confirmado |
| `resource` | varchar | Qué se sincronizó (`warehouses`, ...) | Gestyx | confirmado |
| `triggered_by` | varchar | `manual` (botón) o `scheduled` (cron) | Gestyx | confirmado |
| `status` | varchar | `running`, `success` o `failed` | Gestyx | confirmado |
| `started_at` | timestamptz | Cuándo empezó | Gestyx | confirmado |
| `finished_at` | timestamptz, nulo | Cuándo terminó; nulo si sigue en curso | Gestyx | confirmado |
| `total`, `created`, `updated` | int, nulos | Filas leídas, creadas y actualizadas. Nulos si falló antes de terminar | Gestyx | confirmado |
| `error_kind` | varchar, nulo | `connection`, `login`, `timeout` o `unknown` | Gestyx | confirmado |
| `error_message` | text, nulo | Mensaje del error | Gestyx | confirmado |
| `created_at`, `updated_at` | timestamptz | Los de siempre | Gestyx | confirmado |

Reglas:
- Índice por (`resource`, `started_at`): es la consulta habitual ("últimas ejecuciones de `warehouses`").
- `error_message` guarda lo que responde SQL Server. **No incluye contraseñas**, pero sí puede incluir nombres de
  servidor o usuario: esta tabla no se muestra a cualquier usuario.
- Migración: `AddSyncRuns`. La sincronización de bodegas **ya escribe en ella**: abre una fila `running` al
  empezar y la cierra con `success` (y los contadores) o `failed` (y la causa). Lo hace `SyncRunService`
  (`libs/shared/dms`).
- Causas de error (`error_kind`), que salen del código de error de `mssql` (`classifyDmsError`, una tabla de
  equivalencias que se amplía con una línea):

| `error_kind` | Códigos de `mssql` | Suele significar |
|---|---|---|
| `login` | `ELOGIN` | Contraseña cambiada, usuario inexistente o sin permiso sobre la base |
| `connection` | `ESOCKET`, `EINSTLOOKUP`, `ECONNCLOSED`, `ENOTOPEN` | Servidor caído, puerto cambiado, red o nombre del servidor |
| `timeout` | `ETIMEOUT` | El DMS no respondió a tiempo (10 s al conectar, 30 s por consulta) |
| `unknown` | cualquier otro | Revisar `error_message` |

- Cada ejecución también deja una línea en la consola de la API (`[SyncRunService] ... terminada` o `... falló
  [login]`), con el mensaje completo.

### locations (ubicaciones)
Ubicaciones dentro de una bodega. Pertenecen a una bodega y su código es único dentro de ella.
**Todavía sin diseñar**: falta encontrar su tabla en el DMS.

## Migraciones
Las migraciones están en `apps/api/src/database/migrations/`. La conexión que usa la CLI está en
`apps/api/src/database/data-source.ts` y la lista de entidades en `apps/api/src/database/entities.ts`.

**Una entidad nueva debe añadirse a `entities.ts`**, o la CLI no la verá y la migración saldrá vacía.

Los comandos se ejecutan **dentro del contenedor** (ahí `DB_HOST=db` apunta a la base):

```bash
# 1. Generar la migración a partir de los cambios en las entidades
docker compose -f docker-compose.dev.yml exec api npm run migration:generate -- apps/api/src/database/migrations/NombreDelCambio
# 2. Revisar el SQL del archivo generado ANTES de ejecutarlo
# 3. Ejecutarla
docker compose -f docker-compose.dev.yml exec api npm run migration:run
# Deshacer la última
docker compose -f docker-compose.dev.yml exec api npm run migration:revert
```

Reglas:
- Revisar siempre el SQL generado. Debe contener solo el cambio esperado y no tocar otras tablas.
- Nunca editar una migración que ya se ejecutó en otro entorno: crear una nueva.
- La primera migración (`CreateWarehouses`) activa la extensión `uuid-ossp` (para `uuid_generate_v4()`) y crea
  `warehouses` y `employees`. `employees` es un dominio de práctica y se eliminará con otra migración.
- Las migraciones **no se ejecutan solas al arrancar la API**: se lanzan a mano (o desde el despliegue).

Comprobar el resultado: `docker compose -f docker-compose.dev.yml exec db psql -U <DB_USER> -d <DB_NAME> -c '\d warehouses'`.

## Decisiones
| Fecha | Decisión | Por qué |
|---|---|---|
| 2026-12-02 | Nombrar el identificador del DMS como `dms_id` / `dmsId` | Se explica solo para quien lea el código, sin atarlo a un país |
| 2026-12-02 | El país se resuelve en el adaptador del DMS, no en el dominio | El mismo código sirve para Colombia y Perú |
| 2026-12-02 | Sincronización por consulta programada y botón, sin triggers | Pocas bodegas, cambian poco, y no se toca la base del proveedor |
| 2026-12-02 | `is_active` con valor por defecto `true` | Los campos `inactiva` y `es_bodega_obsoleta` del DMS no sirven |
| 2026-12-02 | Conectar `dms_id` con `dmsId` con nombre explícito en cada columna | Más visible y no necesita paquetes extra |
| 2026-12-02 | Solo se sincronizan las bodegas con `es_bod_vehiculos = 1` | Gestyx solo necesita bodegas de vehículos; las de taller o repuestos no aplican |
| 2026-12-03 | `synchronize` apagado; las tablas cambian solo con migraciones | Historial reproducible y misma base en Colombia y Perú |
| 2026-12-03 | Todas las fechas son `timestamptz` | Instante exacto en UTC, sin ambigüedad entre países |
| 2026-12-03 | Entidad base compartida `GestyxBaseEntity` | `id`, `created_at` y `updated_at` en un solo sitio |
| 2026-12-03 | Las entidades se listan en `entities.ts` para la CLI | Un solo lugar a editar al añadir tablas |
| 2026-12-03 | El servicio de bodegas es de solo lectura (sin `create`) | Gestyx no crea bodegas; entran por el upsert de la sincronización |
| 2026-12-03 | Puerto `WarehouseSource` con adaptador falso primero | Desarrollar y probar sin tocar el DMS real hasta que haya autenticación |
| 2026-12-03 | Una sola conexión compartida al DMS (`libs/dms`), un adaptador por dominio | No repetir la conexión y evitar que `dms` dependa de todos los dominios |
| 2026-12-03 | La sincronización no modifica `is_active` de bodegas existentes | `is_active` lo decide Gestyx; el DMS no aporta ese dato |
| 2026-12-03 | Conectar al DMS de pruebas ya, sin esperar la autenticación; la API no se expone a internet | Sustituir poco a poco el sistema de sincronización anterior (PHP/JS con cron); ver [entorno.md](entorno.md) |
| 2026-12-03 | El adaptador del DMS se elige con `DMS_PROVIDER` y el falso es el valor por defecto | Si falta la variable no se toca el DMS; otro país o ERP solo añade otro adaptador |
| 2026-12-03 | Una tabla genérica `sync_runs` (con `resource`) en `libs/shared/dms` | Un solo cuaderno para todas las sincronizaciones, sin una tabla de registro por dominio |
| 2026-12-03 | Errores del DMS clasificados (`login`, `connection`, `timeout`, `unknown`) y el cliente solo recibe la causa | Distinguir "contraseña cambiada" de "servidor caído" sin filtrar nombres de servidor o usuario |
| 2026-12-03 | La comunicación con el DMS es bidireccional; primero solo lectura | Escribir en el DMS es de mayor riesgo y se diseña aparte, con otro usuario y permisos mínimos |

## Pendiente / no sabemos aún
- Encontrar la **tabla de ubicaciones** en el DMS y sus columnas.
- ¿Las ubicaciones también vienen del DMS, o las crea Gestyx?
- Confirmar qué significa `es_bodega_obsoleta` en el DMS.
- Cómo es el **DMS de Perú**: ¿el mismo producto que el de Colombia o uno distinto?
- Cómo llega Cloud Run al servidor propio del DMS (VPN u otro camino de red).
- Valorar **desactivar** las bodegas que desaparezcan del DMS (hoy no se hace).

## Historial
- 2026-12-02: primer borrador. Decididos `dms_id`, los despliegues por país, la sincronización y las reglas
  de `warehouses`. Creado el dominio `inventory`.
- 2026-12-03: tabla `warehouses` creada con la primera migración. Endpoints de lectura `GET /api/warehouses` y
  `GET /api/warehouses/:id`.
- 2026-12-03: sincronización con adaptador falso (`WarehouseSource`, `WarehouseSyncService`, upsert por `dms_id`,
  `POST /api/warehouses/sync`). Pendiente: pantalla web con el botón "Sincronizar ahora", proteger el `POST`,
  adaptador real de SQL Server y `libs/dms` (solo cuando exista autenticación).
