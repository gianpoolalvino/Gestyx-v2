# Base de datos de Gestyx

> Estado: borrador (se completa módulo a módulo). Última revisión: 2026-12-18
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
Archivo editable: [`database.dbml`](database.dbml). El diseño completo del flujo de VIN que aún no está construido (recepciones, eventos, catálogos) está aparte en [`propuesta-vin.dbml`](propuesta-vin.dbml). Se pega en <https://dbdiagram.io> para verlo dibujado.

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
**Estado: implementada y sincronizada (2026-12-14).** Primera corrida real: 380 ubicaciones creadas.

Origen en el DMS (entorno de pruebas): tabla `bodegas_ubicacion`.

| Columna del DMS | Tipo | Notas |
|---|---|---|
| `bodega` | smallint | Clave foránea a `bodegas.bodega`. Parte de la clave primaria |
| `ubicacion` | varchar(5) | Código de la ubicación. Parte de la clave primaria |
| `descripcion` | varchar(30), nulo permitido | Nombre |
| `Es_taller` | varchar(1), nulo permitido | `S`/`N`/nulo. En las bodegas de vehículos solo hay `N` o nulo, así que **no hace falta filtrarla** |
| `inactiva` | bit | Vale 0 en todas las filas hoy. Por ahora no se usa (igual que en bodegas) |

Datos observados: 1.116 filas en total; **380 en las bodegas de vehículos**, repartidas en 21 de las 22 bodegas
(`9999 DEMOS JAC BOGOTA` no tiene ninguna). La clave `(bodega, ubicacion)` no se repite, ningún código tiene espacios
y ninguna descripción es nula.

Tabla en Gestyx:

| Columna | Tipo | Significado |
|---|---|---|
| `id` | uuid | Clave propia de Gestyx |
| `warehouse_id` | uuid, FK a `warehouses.id` | Bodega a la que pertenece |
| `dms_code` | varchar | Código en el DMS (columna `ubicacion`) |
| `name` | varchar | Columna `descripcion` |
| `is_active` | boolean, por defecto `true` | Igual que en bodegas |
| `synced_at`, `created_at`, `updated_at` | timestamptz | Los de siempre |

Reglas: único por (`warehouse_id`, `dms_code`); solo se sincronizan las ubicaciones de bodegas con
`es_bod_vehiculos = 1`; primero se sincronizan las bodegas y después las ubicaciones; si una ubicación apunta a una
bodega que aún no existe en Gestyx, se omite y se anota en el log. El `FOREIGN KEY` usa `ON DELETE RESTRICT`
(no se puede borrar una bodega con ubicaciones).

Cómo se sincroniza: `LocationSyncService` (upsert por bodega + código, no toca `is_active`), con el puerto
`LocationSource` (adaptador falso y adaptador SQL Server, elegido con `DMS_PROVIDER`) y registro en `sync_runs` con
`resource = 'locations'`. `fetchLocations()` trae todas con un `JOIN` a `bodegas`; `fetchLocations(bodega)` usa el
parámetro `@bodega`. Endpoints: `GET /api/locations?warehouseId=<uuid>` y `POST /api/locations/sync`.
El cron (`npm run sync:catalogs`) sincroniza primero bodegas y después ubicaciones.

### boxes (box dentro de una ubicación)
Un **box** es un lugar interno de una ubicación (una ubicación tiene varios box). **No existe en el DMS**: se crea y se
edita en Gestyx, y la sincronización nunca lo toca. **Estado: implementada (2026-12-17), probada por API.**

| Columna | Notas |
|---|---|
| `id` | Clave propia de Gestyx (uuid) |
| `location_id` | FK a `locations`, `RESTRICT`. Un box no cambia de ubicación (se crea otro) |
| `name` | Nombre (p. ej. «Recepción motos»). **Único dentro de su ubicación** (`UNIQUE(location_id, name)`). No hay código: el usuario solo escribe el nombre |
| `is_active` | Activo/inactivo. No se borran box: pueden tener vehículos asignados |

Vehículos: `vehicles.box_id` (FK a `boxes`, nulo = sin box). Se asigna **solo en Gestyx** con
`PATCH /api/vehicles/:id/box` (`{"boxId": "<uuid>"}` o `{"boxId": null}` para quitarlo); el box debe ser de la
**misma ubicación** del vehículo (si no, 400). La sincronización conserva el box del vehículo, salvo que el DMS lo
mueva a otra ubicación: entonces `box_id` vuelve a nulo porque el box anterior ya no aplica.

Endpoints: `GET /api/boxes` (`locationId` opcional), `GET /api/boxes/:id`, `POST /api/boxes`
(`locationId`, `name`, `isActive` opcional; 409 si el nombre ya existe en la ubicación) y `PATCH /api/boxes/:id`
(`name`, `isActive`). En pantalla: columna «Box (n)» en las ubicaciones, que abre el diálogo de esa ubicación.

**Cambio de box (pantalla `/traslados/box`, menú **Traslados → Box**, 2026-12-18; el grupo Traslados tiene también «Ubicación» y «Bodega», aún «Pronto»).** Se busca o escanea el VIN (basta con
los últimos 6 caracteres; mismo escáner que el ingreso), se ve su ubicación y box actual, se elige el destino entre los **boxes
activos de esa misma ubicación** (el actual aparece marcado y no se puede elegir; «Sin box» solo si ya tiene uno) y se confirma con
`PATCH /api/vehicles/:id/box`. No necesita tabla nueva: el historial es el evento `box_changed` de `vehicle_events` (box anterior →
nuevo). Solo aparecen vehículos con el ingreso ya cerrado (los de una tanda abierta están ocultos). Un traslado **entre ubicaciones**
(con transportista y recepción en destino) es otro caso y tendrá su propia tabla (`vehicle_transfers`), aún no implementado.

### dms_vehicle_arrivals (buzón de entrada de vehículos)
Lo que el DMS dice que existe, **antes** de que alguien confirme que el vehículo llegó. No es el vehículo registrado:
es su «buzón». **Estado: implementada (2026-12-18), probada con el adaptador falso. La vista del DMS de pruebas está
vacía (0 filas), así que falta probarla con datos reales.**

Flujo completo (lo que falta está marcado):
```
DMS (vista v_an_pdiinventarios) ─▶ dms_vehicle_arrivals ─▶ recepción (`POST /api/arrivals/:id/reception`) ─▶ vehicles + trazabilidad
        solo lectura               buzón: pending / needs_review      vehicle_receptions
```
El diseño completo de lo que viene después (recepciones, eventos, catálogos de marca/modelo/color) está en
[`propuesta-vin.dbml`](propuesta-vin.dbml), **no implementado**.

| Columna | Tipo | Significado | Quién manda | Estado |
|---|---|---|---|---|
| `id` | uuid | Clave propia de Gestyx | Gestyx | confirmado |
| `vin` | varchar, **único** | VIN normalizado (mayúsculas, sin espacios). Es la clave: el DMS no trae id propio | DMS | confirmado |
| `engine_number`, `plate`, `brand_code`, `brand`, `model_code`, `model`, `model_year`, `mileage`, `color_code`, `color` | varios, todos nulos | Lo que trae la vista (mismo mapeo que se describe en `vehicles` más abajo) | DMS | confirmado |
| `warehouse_dms_id` | varchar, nulo | Código de la bodega según el DMS (`CODIGO_BODEGA`). **Sin FK a propósito** | DMS | confirmado |
| `location_dms_code` | varchar, nulo | Código de la ubicación según el DMS (`CODIGO_UBICACION`). **Sin FK a propósito** | DMS | confirmado |
| `payload_hash` | varchar | Huella (SHA-256) de los campos de arriba; si cambia, el DMS modificó algo | Gestyx | confirmado |
| `status` | varchar | `pending`, `needs_review`, `registered` o `discarded` (con `CHECK` en la base) | Gestyx | confirmado |
| `review_reason` | varchar, nulo | Observación del VIN (hoy solo `invalid_vin_length`). Se queda aunque el arrival se reciba: así el vehículo conserva su observación | Gestyx | confirmado |
| `last_seen_at` | timestamptz | Última vez que el DMS mostró este vehículo | Gestyx | confirmado |
| `vehicle_id` | uuid, nulo, FK a `vehicles`, **único** | Vehículo creado al recibir este arrival. Nulo hasta entonces. `CHECK`: está `registered` si y solo si tiene `vehicle_id` | Gestyx | confirmado |
| `created_at`, `updated_at` | timestamptz | `created_at` = cuándo se detectó. `updated_at` solo cambia cuando cambian los **datos** | Gestyx | confirmado |

Estados:
| `status` | Significa |
|---|---|
| `pending` | Datos válidos, esperando que alguien registre la recepción |
| `needs_review` | Algo dudoso (hoy: el VIN no mide 17 caracteres). **Igual se puede recibir**, con su observación (`review_reason`) |
| `registered` | Ya se recibió físicamente y tiene `vehicle_id`. Lo marcará `RegisterVehicleReception` (el caso de uso aún no existe) |
| `discarded` | Alguien decidió ignorarlo (aún no existe la pantalla) |

Se usa **un solo campo de estado** y no un boolean de «revisión» aparte, para que no existan combinaciones sin sentido
(p. ej. registrado y en revisión a la vez). Un VIN de largo distinto a 17 **no se rechaza**: en los datos del sistema
anterior hay 5 en Perú (18 caracteres) y 51 en Colombia (de 0 a 21), así que se guarda y queda para revisión manual.

Reglas de la sincronización (`SyncArrivalsUseCase`, que usa `planArrival` del dominio):
| Situación del vehículo que muestra el DMS | Qué se hace |
|---|---|
| No está en el buzón | Se crea (`pending`, o `needs_review` si el VIN no mide 17) |
| Está, sigue `pending`/`needs_review` y la huella cambió | Se actualizan sus datos |
| Está, sigue `pending`/`needs_review` y la huella es igual | No se tocan los datos |
| Está y ya es `registered`/`discarded` | Sus datos quedan **congelados**, aunque el DMS los cambie |
| Cualquier vehículo que el DMS mostró | Se actualiza `last_seen_at` (y **no** `updated_at`) |
| Un vehículo del buzón que el DMS ya no muestra | No se toca. **Nunca se borra ni se descarta** por no aparecer |

- La **vista solo muestra el mes en curso** (ver la nota en `vehicles`): que un vehículo desaparezca de la vista no
  significa que se haya ido. `last_seen_at` guarda cuándo se vio por última vez.
- Si el DMS devuelve cero vehículos no se modifica nada y se anota un aviso en el log.
- Si un VIN viene repetido (aunque cambie en mayúsculas o espacios) gana la última fila.
- Todo el lote se guarda en **una transacción**: si algo falla, no se guarda nada.
- La bodega y la ubicación se guardan como **códigos del DMS, sin FK**, para que un vehículo con una bodega que Gestyx
  aún no tiene entre igual al buzón. Se unen con `warehouses.dms_id` y con `locations` (`warehouse_id` + `dms_code`) al
  momento de recibirlo. Cuando exista la recepción, el usuario elegirá solo entre **las ubicaciones de la bodega del
  vehículo** y los box de la ubicación elegida.
- Se registra en `sync_runs` con `resource = 'vehicle-arrivals'`. El cron (`npm run sync:catalogs`) lo ejecuta como
  último paso, después de bodegas y ubicaciones.
- Índices: único por `vin`, y (`status`, `created_at`) para listar las bandejas.

Endpoints:
- `GET /api/arrivals` lista el buzón. Parámetros: `status` (por defecto `pending`; si no es uno de los 4 valores,
  400), `search` (texto dentro de VIN, placa o número de motor) y `limit` (por defecto 100, máximo 500). Los más
  recientes primero.
- `POST /api/arrivals/sync` copia los vehículos del DMS al buzón. Responde como el resto de sincronizaciones
  (502 si falla el DMS, 409 si ya hay otra en curso) y devuelve `{ total, created, updated }`. **Mismo aviso que
  `POST /api/warehouses/sync`: hoy no está protegido.**

Cómo está hecho: **primer módulo con capas** (versión ligera de DDD y hexagonal), en `libs/inventory/api/src/lib/arrivals/`:
- `domain/`: reglas puras, sin base de datos ni Nest (`vin.ts`, `arrival-status.ts`, `arrival-fingerprint.ts`,
  `arrival-plan.ts`). Tienen pruebas (`npx nx test api-inventory`).
- `application/`: los casos de uso (`SyncArrivalsUseCase`, `ListArrivalsUseCase`) y los **puertos**:
  `ArrivalRepository` (dónde se guarda) y `VehicleSource` (de dónde salen los vehículos).
- `infrastructure/`: entidad de TypeORM, repositorio, mapper y controlador de lectura.
- Los adaptadores del DMS (`sql-server-vehicle-source.ts`, `fake-vehicle-source.ts`) y el `POST /arrivals/sync` siguen
  en `dms/vehicles/`, como el resto de sincronizaciones.

### vehicle_receptions (recepción de vehículos)
Confirmación física de que un vehículo del buzón llegó: alguien lo recibe y dice dónde lo deja. Al registrarla se
crea el vehículo. **Estado: implementada (migración `AddVehicleReceptions`, caso de uso
`RegisterVehicleReceptionUseCase` y `POST /api/arrivals/:id/reception`, 2026-12-18). Falta la pantalla.**

**Proceso de la persona de bodega** (explicado por el negocio, 2026-12-18):
1. Entra a *Ingreso de VIN*, declara si es **una recepción o varias**, y escanea. El **QR trae solo el VIN en texto**;
   también hay código de barras o se escribe (basta con los últimos 6). Todo usa la misma búsqueda por VIN.
2. Si el VIN está en el buzón se completan sus datos; la persona elige la **ubicación de la bodega que mandó el VIN** y
   el **box** (puede ser «Por ingresar Tenjo» u otra). Al registrar, la recepción **se guarda en ese momento** y se
   escribe su evento `received`: así empieza la trazabilidad.
3. Mientras la tanda siga abierta (`in_progress`), los vehículos **no se muestran** en el inventario (`GET /api/vehicles`).
4. Al terminar de registrar se cierra la tanda: se indica el número de la **guía (opcional)**, se vincula a todas las
   recepciones y pasan a `completed`: **recién ahí aparecen** en el inventario.

**La guía**: no la generamos nosotros, la suben. Aquí solo se guarda y se vincula. Cuando exista la subida, **el
archivo se guarda en S3 recién al procesar** (al cerrar la tanda), no antes; hasta entonces la persona lo ve en su
navegador. Por ahora se guarda solo el número. Una tanda tiene **una guía** (varias guías por tanda no están
contempladas todavía; el vínculo está en cada recepción, así que no hará falta cambiar la base). Ayuda futura: el OCR
puede proponer el número y los VIN de la guía, pero siempre se podrá corregir y solo se ofrecerán los VIN de esa tanda.

**Una recepción abierta no se puede deshacer** (opción A elegida): el vehículo y su evento ya existen y el diario no se
borra. Los errores se corrigen después. Como la guía es opcional, **toda tanda abierta se puede cerrar siempre**, así
que nada queda atascado. Más adelante se puede añadir una acción de *anular* que no borre (deja el vehículo marcado y
un evento que lo dice). La alternativa descartada (B) era guardar un borrador y crear el vehículo solo al cerrar: permite
cancelar, pero cambia todo el flujo.

**Endpoints de la tanda:**
- `GET /api/arrivals?status=receivable&search=...`: los que se pueden recibir (`pending` y `needs_review`) que coinciden
  con el texto (VIN completo o últimos 6, placa o motor). Es la búsqueda del escáner.
- `GET /api/receptions?status=in_progress`: las recepciones «en registro» (con VIN, placa, marca, modelo y color), para
  retomar una tanda que quedó abierta.
- `POST /api/receptions/complete`: cuerpo `receptionIds` (obligatorio), `deliveryNoteNumber` y `actorEmail`
  (opcionales). Una sola transacción con las recepciones bloqueadas (`FOR UPDATE`, en orden de id): si trae número,
  busca o crea la guía por su número normalizado y la vincula a todas; si no trae, **deja la guía que cada recepción ya
  tuviera** (se pudo indicar al registrarla). Las marca `completed`. 400 si no hay ids, 404 si alguna no existe,
  409 si alguna ya estaba cerrada. Si dos personas cierran la misma tanda a la vez, una recibe 200 y la otra 409.

**Pantalla de ingreso** (`/inventario/ingreso`, menú *Inventario → Ingreso de vehículos*; `ReceptionsList` en
`libs/inventory/web/src/lib/reception/`). Es **una sola lista para todos los tamaños de pantalla**: encabezado, cuatro
tarjetas (*Ingresos hoy*, *En registro*, *Por ingresar*, *Con observación*), filtros y una tabla con paginación siempre
visible. **«Nuevo ingreso» lleva a una pantalla completa por pasos** (`NewEntryPage`, ruta `/inventario/ingreso/nuevo`; ver abajo).
- **Tabla responsiva:** PC = 7 columnas; tableta = VIN, hora, modelo (con la ubicación debajo) y estado; celular = VIN
  (con modelo, hora y ubicación debajo) y estado.
- **Filtros:** búsqueda, rango de fechas (de **2015** a hoy; por defecto hoy), **marca y bodega con casillas (varias a
  la vez)** y estado. Cada valor elegido sale como etiqueta que se quita sola, con «Restablecer todo». En celular se
  abren con el botón *Filtros*. El rango se pide a la API; lo demás se filtra en el navegador. Si llegan 500 ingresos
  (el tope por consulta) avisa que puede haber más.
- **Colores** de la franja del menú lateral: rojo `#de151c` (acción), azul `#2370b7` (en registro), verde azulado
  `#099b99` (registrado) y amarillo `#c9b416` (por ingresar), definidos como `brand-*` en `apps/web/src/styles.css`.
  No se agrupa por guía (la guía es opcional y se vincula al cerrar la tanda).

**Nuevo ingreso vehicular** (`/inventario/ingreso/nuevo`, `NewEntryPage`), pantalla completa y responsiva, a partir del
mockup `ingresovin.png`: encabezado con «Volver», título, «Paso x de 3» y las acciones (arriba a la derecha en PC; fijas
abajo, con el botón principal arriba y a todo el ancho, en celular y tableta), y un stepper de tres pasos:
1. **Vehículos:** se arma la tanda escaneando o escribiendo los VIN; cada uno se *agrega* (todavía no se registra). Un
   código escaneado con un solo resultado se agrega directo. Una tanda de un vehículo es el «uno» de antes: ya no se
   pregunta «uno o varios».
2. **Datos:** una tira con los vehículos de la tanda (*Guardado / En curso / Pendiente*) y, por vehículo, a la izquierda
   sus datos y «Recepción y ubicación» (ubicación, box y kilometraje) y a la derecha las pestañas **Checklist de ingreso**
   (con su contador «x / 12»), **Fotos del vehículo («n/4»)** y **Observaciones**. En celular todo va en una columna. «Guardar y siguiente» registra ese
   vehículo (queda «en registro») y pasa al siguiente; el último dice «Guardar y terminar».
3. **Confirmar:** a la izquierda, la tanda guardada; a la derecha, la **guía de remisión de la tanda** (opcional: número +
   foto o PDF, una sola para todos) y «Cerrar registro», que hace visibles los vehículos en el inventario. «Agregar otro
   vehículo» vuelve al paso 1 sin perder lo guardado.
- **La guía va al final, por tanda, y sus VIN deben ser los de la tanda.** Al subir la foto, el navegador la lee con OCR
  (`tesseract.js`, sin salir de la pantalla: el motor y el idioma se sirven desde `/tesseract`, ver `apps/web/project.json`)
  y saca los VIN (16 a 18 letras y números, con O→0 e I→1). La lista de VIN de la guía se puede corregir: quitar uno,
  agregar a mano o aceptar la sugerencia «¿Es …?» cuando uno mal leído se parece a uno de la tanda que falta. Cada
  vehículo de la tanda muestra *En la guía* / *No figura en la guía*. **Si la guía trae un VIN de más o de menos, no se
  puede cerrar** (2 vehículos en la tanda y 3 en la guía = bloqueado). Con el archivo adjuntado, el cierre manda
  `guideVins` y **el servidor vuelve a comprobarlo** (422 `guide_vins_mismatch`, sin cerrar nada). La regla vive en
  `contracts` (`compareVins`), igual para el front y la API. Sin archivo de guía no hay nada que comparar y se puede
  cerrar (con o sin número).
- **Límites:** los PDF aún no se leen solos (no hay forma de convertirlos en imagen): se arma la lista a mano. La foto
  debe ser nítida. Los VIN de la guía no se guardan (solo el número y el vínculo); guardarlos para reportes de diferencias
  como en el mockup «por guía» sería el siguiente paso. El archivo de la guía sigue sin guardarse (falta S3/SeaweedFS).
- **La guía se manda en el cierre:** `POST /api/receptions/complete` (`deliveryNoteNumber`, `guideVins`) la vincula a
  todas las recepciones. `POST /api/arrivals/:id/reception` también acepta `deliveryNoteNumber`, pero esta pantalla ya no
  lo usa.
- **Checklist de ingreso** (igual para todos los vehículos; la lista vive en `contracts/src/lib/reception-checklist.ts`):
  12 puntos = *Llaves* (copias, 0–20) + 11 de sí/no agrupados en Documentación y llaves, Herramienta y seguridad y
  Equipamiento y accesorios, más *Otros accesorios* (texto libre, no cuenta). Es **opcional** al guardar. Se guarda como
  JSON en `vehicle_receptions.checklist` (`jsonb`, nulo si no se llenó): `{version, items:{jack:true,…}, keyCopies,
  otherAccessories}`. Un ítem sin contestar no aparece en `items`; `version` permite cambiar la lista sin romper los
  ingresos viejos. El servidor valida (`normalizeChecklist`): claves que no existan, valores que no sean sí/no o copias
  fuera de rango → 400 `invalid_checklist`. Migración `AddReceptionChecklist`.
- **Si un vehículo no se puede guardar** (no hay ubicación elegida, la bodega no tiene ubicaciones en Gestyx o no existe),
  la pantalla dice por qué y, si ya hay vehículos guardados, ofrece «Ir a confirmar»: el paso 3 avisa cuántos quedaron
  sin guardar y se cierra solo con lo guardado.
- **Reiniciar los datos de prueba:** `seeds/arrivals-reset.sql` borra todo lo de los VIN `SEED*` (arrivals, recepciones,
  vehículos, eventos y guías huérfanas) y `seeds/arrivals.sql` los vuelve a cargar.
- **Fotos del vehículo:** la pestaña ya existe con 4 posiciones (delantera, posterior, lateral izquierdo y derecho; la lista
  está en `contracts/src/lib/vehicle-photos.ts` y puede variar por país). Se guardan en S3 (SeaweedFS) al guardar el vehículo, en `{S3_PREFIX}/ingresosvin/{VIN}/` (tabla `reception_photos`). Antes de eso la foto se ve en
  pantalla (en el celular abre la cámara) la pantalla. Las 4 fotos caben en una fila (PC) o
  en 2×2 (celular), sin recuadros con scroll propio: la pantalla tiene un solo scroll.
- **Ver un ingreso (`/inventario/ingreso/:id`):** la lista tiene la columna «Acciones» con un ojito por fila. Abre una
  pantalla de solo lectura (estructura del mockup `detallevin.pdf`): arriba el VIN, el estado y quién/cuándo lo ingresó;
  a la izquierda Vehículo, Recepción, la guía de remisión con TODOS los vehículos que vinieron en ella (una guía : n
  vehículos; desde ahí se abre cada uno), el checklist («n de 12 presentes · llaves · Falta: …», lo faltante resaltado) y
  las observaciones; a la derecha una tarjeta de fotos (hoy «Este ingreso no tiene fotos») y el historial, que suma al
  diario del vehículo el checklist, la guía vinculada y el cierre. Un solo formato de fecha («18 dic 2026, 14:19»).
  No hay todavía Imprimir QR ni Descargar acta (necesitan decidir librería de QR y de PDF). El archivo de la guía aún no se guarda (falta el servicio de archivos): se ve el número
  y un aviso. API: `GET /api/receptions/:id` (400 si el id no es UUID, 404 si no existe).
  **Corregir datos** (enlace arriba a la derecha, y «Completar ahora» si no hay checklist): abre una ventana con kilometraje, observaciones y el
  checklist (mismo componente que el paso 2, `gx-checklist-editor`). API: `PATCH /api/receptions/:id` con lo que cambia (`undefined` no se toca, `null`
  borra; el checklist se manda completo). El servidor descarta lo que ya es igual y, si algo cambió, deja un evento `reception_edited` con qué se
  corrigió, en la misma transacción. El kilometraje del vehículo acompaña a la corrección solo si todavía era el de la recepción. 400 si no se indica
  nada o el checklist no es válido; 404 si no existe. Todavía no se puede corregir el box (eso va por `PATCH /api/vehicles/:id/box`), la guía ni el VIN.
- **Paso 1 (según el mockup `nuevoIngreso.pdf`):** sin el bloque de pasos arriba (solo la etiqueta «Paso 1 de 3»);
  escanear (azul) o escribir el VIN con «Agregar» (un solo resultado se agrega directo; varios se listan para elegir);
  la tanda a la derecha; aviso amarillo de ingresos sin cerrar con «Ahora no» / «Continuar ese ingreso»; y en PC una
  barra al pie con el estado a la izquierda y Cancelar / Continuar a la derecha.
- **Diseño del paso 2 (según los mockups `paso1-paso2.pdf` y `paso2-pdf.pdf`):** sin bloque de pasos arriba; el checklist
  son botones marcables («llegó») con «Todo llegó» / «Limpiar» y el contador «n de 12 llegaron» (Llaves lleva cantidad de
  copias). Lo marcado va como `true`; si se marcó algo o se contaron llaves, lo no marcado se manda como `false` («no
  llegó»); si no se tocó nada, el checklist no se manda. Las fotos son 4 vistas con silueta, «Subir varias a la vez»
  (reparte en las vistas vacías; las que sobran son de detalle) y «Fotos de detalle»; siguen solo en pantalla.
  Box y kilometraje van lado a lado. Al pie (PC): «← Vehículos / pestaña anterior», el estado del vehículo, «Guardar» y
  «Siguiente: …».
- **Recorrido del paso 2:** el botón principal dice «Siguiente: Fotos», «Siguiente: Observaciones» y, en la última
  pestaña, «Guardar y siguiente (n/total)». Abajo del panel hay «Anterior» y «Siguiente» (PC); en celular y tableta lo
  hace el botón fijo. Al guardar o cambiar de paso, la pantalla vuelve arriba y el siguiente vehículo empieza en el checklist.
- **Vehículo que no se puede guardar:** el aviso trae ahí mismo «Quitar este vehículo» e «Ir a confirmar». Si quitas el
  único vehículo, se vuelve al paso 1.
- **Si se sale a medias**, lo ya guardado queda «en registro» (visible en la lista y en las tarjetas) y al volver a
  entrar se ofrece retomarlo en el paso de confirmar.

- **Escáner:** `@zxing/browser` (QR, Code 128, Code 39, DataMatrix, PDF417) con la cámara trasera. **La cámara solo
  funciona en una conexión segura (https o localhost)**; si no, la pantalla lo explica y se escribe el VIN. Una pistola
  lectora funciona también (escribe el VIN y pulsa Enter).
- **Búsqueda:** desde 6 caracteres (los últimos 6 o el VIN completo) sobre `GET /api/arrivals?status=receivable`. Un
  código escaneado con un solo resultado lo agrega directo a la tanda.
- **Ubicación y box:** solo las de la bodega del VIN (`GET /api/locations?warehouseId=`, `GET /api/boxes?locationId=`); queda
  elegida la ubicación que dijo el DMS. La regla se valida también en el servidor.
- **VIN con observación** (`needs_review`): se marca en la lista y se avisa en el formulario, pero se puede registrar. El
  aviso se decide por lo que dijo el servidor, no por el largo que calcule la pantalla.
- **Guía:** se elige una foto o PDF (se ve en pantalla) y se escribe el número, que se normaliza al salir del campo. **El
  archivo todavía no se guarda en ningún sitio** (falta lo de S3/SeaweedFS): solo se guarda el número.
- **API de la lista:** `GET /api/receptions?status=all|in_progress|completed&from=&to=&limit=` (fechas ISO; `to` excluido;
  400 si no son válidas) devuelve además la bodega, ubicación y box (nombres). `GET /api/receptions/summary?since=` da
  las cifras de las tarjetas; `since` lo manda el navegador (inicio de **su** día) porque el servidor no sabe la zona
  horaria de quien consulta.
- **Ingresos sin cerrar:** al abrir la pantalla avisa si hay recepciones `in_progress` y permite retomarlas. Sin login no
  se sabe de quién son, así que se muestran todas.
- **Textos:** todos en `reception-copy.ts` (tuteo, botones con verbo, errores que dicen qué hacer).
- **Tema:** el color de las acciones es el primario del tema (`gestyx-preset.ts`, hoy rojo); los mockups usan azul.
  Cambiarlo es un solo sitio, pero afecta a toda la app.

**Única entrada de vehículos:** `RegisterVehicleReceptionUseCase` es el único código que crea filas en `vehicles`
(no hay otro `POST`, la sincronización no escribe ahí y el seed ya se borró). Es una regla del código, no de la base
de datos: `arrivals.vehicle_id` solo enlaza arrival y vehículo. Quien añada otra vía de entrada debe saberlo.

**Endpoint** `POST /api/arrivals/:id/reception`. Cuerpo: `locationId` (obligatorio), `boxId`, `mileage`, `notes`,
`receivedByEmail` (opcionales). Respuestas: 201 recibido; 400 id/cuerpo inválido, ubicación que no es de la bodega del
vehículo o box que no es de la ubicación; 404 no existe arrival, ubicación o box; 409 no está `pending` / ya recibido /
VIN ya existe; 422 falta marca o bodega en el DMS, o Gestyx no tiene esa bodega. Los mensajes están en
`arrivals/infrastructure/reception-http-error.ts`.

| Columna | Tipo | Significado | Quién manda | Estado |
|---|---|---|---|---|
| `id` | uuid | Clave propia de Gestyx | Gestyx | confirmado |
| `arrival_id` | uuid, FK a `dms_vehicle_arrivals`, **único** | Arrival del que sale. Único: un arrival se recibe una sola vez | Gestyx | confirmado |
| `vehicle_id` | uuid, FK a `vehicles` | Vehículo creado al recibir | Gestyx | confirmado |
| `location_id` | uuid, FK a `locations` | Ubicación donde se dejó. Obligatoria | Gestyx | confirmado |
| `box_id` | uuid, nulo, FK a `boxes` | Box donde se dejó. Opcional | Gestyx | confirmado |
| `status` | varchar con `CHECK` | `in_progress` (el registro de la tanda sigue abierto y el vehículo está oculto) o `completed` (tanda cerrada). Por defecto `in_progress` | Gestyx | confirmado |
| `completed_at` | timestamptz, nulo | Cuándo se cerró la tanda. `CHECK`: está `completed` si y solo si tiene fecha de cierre | Gestyx | confirmado |
| `delivery_note_id` | uuid, nulo, FK a `delivery_notes` | Guía con la que llegó. **Opcional** (no todas las recepciones traen guía; la pantalla lo valida, no la base). Una guía, muchas recepciones | Gestyx | confirmado |
| `mileage` | integer, nulo | Kilometraje al recibirlo | Gestyx | confirmado |
| `received_by_email` | varchar, nulo | Quién lo recibió. Es el correo del login con Google; nulo mientras no exista. No hay tabla de usuarios propia | Gestyx | confirmado |
| `received_at` | timestamptz | Cuándo se recibió | Gestyx | confirmado |
| `notes` | text, nulo | Observaciones | Gestyx | confirmado |
| `created_at`, `updated_at` | timestamptz | Los de siempre | Gestyx | confirmado |

La **bodega no se guarda aquí**: sale de `location_id` (`locations.warehouse_id`). Guardarla en dos sitios permitiría que
no coincidan. Las llaves foráneas usan `ON DELETE RESTRICT` (no se puede borrar un vehículo, ubicación o box con
recepciones). La **guía de remisión no se guarda aquí**: está en `delivery_notes` (una guía, muchos VIN, porque antes se subía una
vez por cada VIN) y esta tabla solo apunta a ella con `delivery_note_id`.

**Reglas** (las aplica el servidor con `checkReception`, en `arrivals/domain/reception-rules.ts`, con pruebas). Un
vehículo solo se puede recibir si:
1. su arrival está `pending` o `needs_review` (un VIN de más o de menos de 17 caracteres igual entra, con su observación en el arrival; uno `registered` o `discarded` se rechaza);
2. tiene código de marca (`vehicles.brand_code` es obligatorio);
3. el DMS dijo su bodega y **Gestyx ya la tiene** (si no, hay que sincronizar las bodegas);
4. la ubicación elegida es **de esa bodega**;
5. el box elegido, si hay, es **de esa ubicación**.

La pantalla debe ofrecer solo las ubicaciones de la bodega del vehículo (`GET /api/locations?warehouseId=`) y los box
de la ubicación elegida (`GET /api/boxes?locationId=`), y preseleccionar la ubicación que dijo el DMS
(`location_dms_code`) si existe. **Pero la regla se valida también en el servidor**, no solo en la pantalla.

**Cómo se evita recibir dos veces el mismo vehículo** (tres defensas; la de más arriba actúa primero):
1. **Regla de negocio:** solo se recibe un `pending`; al recibirlo pasa a `registered`, y el segundo intento recibe un
   mensaje claro. Sola no basta: si dos personas consultan a la vez, las dos ven `pending`.
2. **Bloqueo de la fila del arrival** (*bloqueo pesimista*, en SQL `SELECT … FOR UPDATE`; en TypeORM
   `lock: { mode: 'pessimistic_write' }` **dentro de una transacción**). La segunda persona espera a que la primera
   termine y entonces ve `registered`. El bloqueo se suelta solo al confirmar o deshacer la transacción. Por eso la
   transacción debe ser **corta**: sin llamadas al DMS ni a otros servicios mientras la fila está bloqueada.
3. **Restricciones únicas**, como última defensa: `vehicle_receptions.arrival_id`, `vehicles.vin` y
   `dms_vehicle_arrivals.vehicle_id`. Aunque el código tuviera un error, la base rechaza la segunda inserción; el
   servidor debe convertir ese error en un **409 Conflict** legible. Además, el `CHECK` de `dms_vehicle_arrivals`
   impide que un arrival quede `registered` sin vehículo o con vehículo sin estar `registered`.

Demostrado con dos sesiones simultáneas (2026-12-18): sin bloqueo se crearon **2 vehículos** para el mismo VIN; con
`FOR UPDATE`, **1**; y sin bloqueo pero con `UNIQUE(vin)`, la base rechazó al segundo con un error de clave duplicada.

### delivery_notes (guías de remisión)
El documento que acompaña a los vehículos cuando llegan. En el sistema antiguo se subía **una vez por cada VIN**
(`ingresovin.imagenGuia`, `detallecargamasivaingreso.numeroGuia` y `rutaImagenGuia`). Aquí una guía se registra **una
sola vez** y se relaciona con **muchas** recepciones. **Estado: la tabla existe (migración `AddDeliveryNotes`,
2026-12-18); faltan la subida del archivo, los endpoints y la pantalla.**

| Columna | Tipo | Significado |
|---|---|---|
| `id`, `created_at`, `updated_at` | | Los de siempre |
| `number` | varchar, **único** | Número de la guía tal como figura (serie-número), normalizado: sin espacios y en mayúsculas |
| `file_key` | varchar, nulo | Dónde quedó guardado el archivo (foto o PDF). Nulo si aún no se subió |
| `file_name` | varchar, nulo | Nombre original del archivo |
| `file_mime` | varchar, nulo | Tipo del archivo (`application/pdf`, `image/jpeg`...) |
| `uploaded_by_email` | varchar, nulo | Quién la registró (correo del login con Google); nulo mientras no exista el login |
| `notes` | text, nulo | Observaciones |

`CHECK`: `file_key` y `file_name` van juntos (los dos o ninguno). **Relación:** `vehicle_receptions.delivery_note_id`
(FK `RESTRICT`, nulo): muchas recepciones apuntan a la misma guía, y una recepción puede no tener guía (se adjunta
después). No se puede borrar una guía que tiene recepciones.

**Cómo se relaciona y cuándo se sube** (propuesta, aún sin construir): como el enlace es opcional, caben las dos
formas: (a) **al recibir**, elegir una guía ya registrada (la de los vehículos anteriores del mismo camión) o crear una
con su número y archivo, y que quede como «guía activa» para los siguientes VIN; (b) **después**, seleccionar varias
recepciones y adjuntarles una guía en bloque. Recibir nunca queda bloqueado por no tener guía.

### vehicle_events (diario / trazabilidad del vehículo)
Cada cosa que le pasa a un vehículo es una fila nueva. **Solo se agregan filas: nunca se editan ni se borran**, y eso
lo garantiza la base con un *trigger* (`UPDATE`, `DELETE` y `TRUNCATE` se rechazan). `vehicles` guarda dónde está el
vehículo ahora; este diario guarda cómo llegó ahí. Migración `AddVehicleEvents` (2026-12-18).

| Columna | Tipo | Significado |
|---|---|---|
| `id`, `created_at`, `updated_at` | | Los de siempre |
| `vehicle_id` | uuid, FK a `vehicles` (RESTRICT) | Vehículo al que le pasó |
| `type` | varchar con `CHECK` | `received`, `box_changed`, `reception_edited`, `transfer_sent` o `transfer_received` (se amplía el `CHECK` al añadir tipos) |
| `occurred_at` | timestamptz | Cuándo ocurrió |
| `actor_email` | varchar, nulo | Quién lo hizo (correo del login con Google); nulo mientras no exista el login |
| `from_location_id`, `to_location_id` | uuid, nulos, FK a `locations` | Para movimientos entre ubicaciones |
| `from_box_id`, `to_box_id` | uuid, nulos, FK a `boxes` | Para cambios de box |
| `reception_id` | uuid, nulo, FK a `vehicle_receptions` | Solo en `received`: la recepción que lo originó |
| `transfer_id` | uuid, nulo, FK a `vehicle_transfers` | Solo en `transfer_sent` y `transfer_received`: el traslado |
| `notes` | text, nulo | Observaciones |

Índice en `(vehicle_id, occurred_at)`. `CHECK`: un evento es `received` si y solo si tiene `reception_id`, y es de traslado si y solo si tiene `transfer_id`.
No hay `metadata jsonb` a propósito: cada dato nuevo merece su columna, no un cajón sin forma.

| Tipo | Cuándo se escribe | Dónde |
|---|---|---|
| `received` | Al recibir el vehículo del buzón: `to_location`, `to_box`, `reception_id`, quién y cuándo | Dentro de la transacción de `RegisterVehicleReceptionUseCase` (si algo falla, tampoco queda el evento) |
| `box_changed` | Al asignar o quitar el box: `from_box`, `to_box`. Si el box no cambia, **no** se escribe | `VehiclesService.assignBox`, en transacción y con la fila del vehículo bloqueada, para que el "box anterior" sea el real |
| `reception_edited` | Al corregir kilometraje, observaciones o checklist de una recepción: en `notes` queda qué se corrigió (p. ej. «Corregido: kilometraje (9 → 120)»). Si nada cambia de verdad, **no** se escribe | `UpdateReceptionUseCase`, en transacción |
| `transfer_sent` | Al enviar un traslado: `from/to_location`, `from/to_box`, `transfer_id`, observaciones | `SendTransferUseCase`, en transacción |
| `transfer_received` | Cuando el destino confirma: `to_location`, `to_box`, `transfer_id` | `ReceiveTransferUseCase`, en transacción |

Lectura: `GET /api/vehicles/:id/events` (del más reciente al más antiguo). `PATCH /api/vehicles/:id/box` acepta
`actorEmail` opcional para el diario.

**Para añadir un tipo de evento** (traslado, venta...): ampliar el `CHECK` en una migración, el tipo en
`contracts/.../vehicle-event.ts` y la entidad, y escribir el evento en la misma transacción que la operación.
**Borrar datos de prueba** exige desactivar el trigger dentro de una transacción
(`ALTER TABLE vehicle_events DISABLE TRIGGER USER` … `ENABLE TRIGGER USER`) y comprobar que quedó activo.

### request_types (tipos de solicitud de vehículos)
Catálogo de los tipos de solicitud (entrega, exhibición, taller...), con el plazo para atenderlos y cuándo avisar si se atrasan. **Es la
base de la futura solicitud de vehículos** (primero la solicitud; el traslado se enlazará a ella, de forma opcional). **Estado:
implementada (2026-12-18), migración `AddRequestTypes`; solo API, todavía sin pantalla.** Se edita en Gestyx; no viene del DMS.

| Columna | Notas |
|---|---|
| `id`, `created_at`, `updated_at` | Los de siempre |
| `code` | **Único.** Clave estable para el código (`delivery`, `exhibition`...): minúsculas, números y guion bajo. **No se cambia** aunque se renombre el tipo |
| `name` | **Único.** Nombre para mostrar («Entrega»); es lo que ve la persona y sí se puede editar |
| `due_days` | Días para atender la solicitud (1 a 365) |
| `first_alert_days`, `final_alert_days` | Día del primer aviso y del aviso final de atraso. `CHECK 0 ≤ primer aviso ≤ aviso final ≤ plazo` |
| `is_active` | Los inactivos no se ofrecen en solicitudes nuevas pero se conservan (no se borran tipos: las solicitudes viejas los usarán) |

Se cargan en la migración los 8 tipos de la base anterior (Colombia, tabla `tiposolicitud`) con sus mismos plazos:

| `code` | Nombre | Plazo | 1.er aviso | Aviso final |
|---|---|---|---|---|
| `delivery` | Entrega | 5 | 3 | 4 |
| `exhibition` | Exhibición | 3 | 1 | 2 |
| `marketing` | Marketing | 2 | 1 | 1 |
| `bodywork` | Carrocería | 3 | 1 | 2 |
| `armoring` | Blindadora | 3 | 1 | 2 |
| `trade_in` | Canje | 5 | 2 | 4 |
| `demo` | Demo | 3 | 1 | 2 |
| `workshop` | Taller | 3 | 1 | 2 |

Endpoints: `GET /api/request-types` (`onlyActive=true` opcional), `GET /api/request-types/:id`, `POST /api/request-types` (409 si el código o el
nombre ya existen; 400 si los plazos no son coherentes) y `PATCH /api/request-types/:id` (`name`, plazos, `isActive`; los plazos se validan
juntos con los que ya había). **Por confirmar:** si los «días» son hábiles o calendario (en la base anterior no se distingue). **Fuera de esta
tabla:** qué usuario puede pedir cada tipo (`tiposolicitudusuario`, 294 permisos): depende de los permisos, que aún no existen.

### vehicle_requests, vehicle_request_items, vehicle_request_events (solicitud de vehículos)
Alguien pide uno o varios vehículos para una ubicación, con un motivo (el tipo de `request_types`). **Estado: implementada (2026-12-18),
migración `AddVehicleRequests`; pantalla de crear lista (2026-12-20), faltan la lista y la gestión de estados.** En Colombia el traslado nace de una solicitud; el enlace entre ambos
(un traslado que dice a qué vehículo de qué solicitud responde) es el paso siguiente y **todavía no existe**.

- **`vehicle_requests` (cabecera):** `number` (correlativo que ve la persona), `request_type_id`, `destination_location_id` (una ubicación
  del sistema, no texto libre como en el sistema anterior), `required_date`, `comment`, `status`, `requested_by_email`.
- **`vehicle_request_items` (un renglón por vehículo):** `request_id`, `vehicle_id`, `status`, `reject_reason`, `status_changed_at`.
  Cada vehículo avanza solo. Un vehículo no puede estar en dos solicitudes abiertas a la vez (índice único parcial).
  `CHECK`: hay motivo si y solo si está rechazado.
- **`vehicle_request_events` (diario, solo se agregan filas):** `created` y cada `status_changed` con vehículo, estado nuevo, quién y notas.

**Estados** (los mismos del sistema anterior): `sent` (enviada) → `received` (recibida) → `processing` (procesando) → `dispatched`
(despachada) → `delivered` (recepcionada por el solicitante); o `rejected` (rechazada, con motivo) desde enviada, recibida o procesando.
Solo se avanza al paso siguiente. **El estado de la solicitud sale de sus vehículos:** el del que va más atrasado entre los que siguen
abiertos; cuando todos terminaron es `delivered` si llegó al menos uno y `rejected` si se rechazaron todos.

**Atrasos:** se calculan al leer con los plazos del tipo (días de calendario): `none` → `first` (primer aviso) → `final` → `overdue`
(venció). Una solicitud terminada no se atrasa. `dueAt` = creación + plazo.

Endpoints: `GET /api/vehicle-requests` (`status`: `open` por defecto, `all` o un estado; `requestTypeId`, `destinationLocationId`,
`vehicleId`, `search` por número o VIN, `limit`), `GET /api/vehicle-requests/:id` (con el diario), `POST /api/vehicle-requests`
(crear; 409 con el VIN y el motivo si un vehículo tiene el ingreso abierto, ya está en el destino o ya está en otra solicitud abierta; 400
fecha anterior a hoy, tipo o ubicación inactivos) y `POST /api/vehicle-requests/:id/status` (`to`, `itemIds` opcional = todos los que
puedan, `notes`, obligatorias al rechazar).

**Pantalla `/solicitudes/nueva` (menú Solicitudes → Nueva):** 1) elegir el tipo (con su plazo), 2) la ubicación de destino (agrupadas por
bodega) y la fecha en que se necesita, 3) agregar vehículos buscando o escaneando el VIN (hasta 50; avisa si ya está en la lista o ya está en
el destino) y un comentario opcional. Al enviar muestra el número y la fecha límite.

**Por decidir / pendiente:** pantallas de lista y de gestión (pasar de estado / rechazar); enlazar el traslado con la solicitud; si los días del plazo son hábiles;
quién puede pedir cada tipo (cuando haya permisos); los datos de quien recibe y quien custodia que tenía la solicitud anterior
(`nombreRecepciona`, `nombreCustodia`...); no se migran las ~16 mil solicitudes anteriores (9.485 son borradores sin número).

### vehicle_transfers (traslado entre ubicaciones)
Un vehículo pasa de una ubicación a otra **de la misma bodega**. **Estado: implementada (2026-12-18), migración `AddVehicleTransfers`.**
Entre bodegas, a taller o por solicitud son otros tipos de traslado: todavía no.

**Cómo funciona, y por qué así (datos reales de `logistica_colombia`, 15.877 traslados de ubicación):**
- Dos pasos: **enviar** y **recibir**. Al enviar, el vehículo **ya queda en la ubicación destino** (y en el box elegido, si lo hay); el
  traslado queda `in_transit` hasta que el destino lo confirme. En el sistema anterior el vehículo también figuraba ya en destino
  (4.206 de 4.277 «en tránsito»): «en tránsito» es un pendiente de confirmar, no una ausencia física. Mover al recibir habría dejado
  para siempre en el origen a la mitad de los vehículos, porque casi la mitad (7.749) nunca se confirmó.
- Si un vehículo se vuelve a trasladar antes de confirmarse, el traslado anterior pasa a `superseded` (así el vehículo nunca queda
  bloqueado por un pendiente olvidado). Un `UNIQUE` parcial garantiza **un solo `in_transit` por vehículo**.
- Solo la misma bodega (en lo anterior, 0 de 11.245 traslados cruzaban bodega). El box de destino es opcional.
- No se traslada un vehículo con el ingreso sin cerrar. Cada paso escribe su evento (`transfer_sent`, `transfer_received`) en
  `vehicle_events`, en la misma transacción y con el vehículo bloqueado (`FOR UPDATE`).

| Columna | Notas |
|---|---|
| `id`, `created_at`, `updated_at` | Los de siempre |
| `vehicle_id` | FK a `vehicles` (RESTRICT) |
| `from_location_id`, `from_box_id` | De dónde sale (el box, nulo si no tenía) |
| `to_location_id`, `to_box_id` | A dónde va. `CHECK from_location_id <> to_location_id` |
| `status` | `in_transit` (enviado), `received` (confirmado) o `superseded` (se volvió a trasladar antes de confirmarse). `CHECK`: `received` si y solo si hay `received_at` |
| `sent_at`, `sent_by_email` | Cuándo y quién (el correo queda nulo hasta el login con Google) |
| `received_at`, `received_by_email`, `receive_notes` | La confirmación del destino |
| `carrier`, `driver`, `truck_plate`, `notes` | Transportista, conductor y placa del camión (texto libre, opcionales) y observaciones al enviar. Sin catálogo de transportistas (el sistema anterior tenía 7): si hace falta, se agrega después |

Endpoints: `POST /api/transfers` (enviar; 400 misma ubicación / otra bodega / box ajeno, 404, 409 ingreso sin cerrar, 422 sin ubicación),
`GET /api/transfers` (`status` por defecto `in_transit`, o `all`; `toLocationId`, `fromLocationId`, `locationId` (origen **o** destino), `vehicleId`, `search`, `limit`),
`GET /api/transfers/:id` y `POST /api/transfers/:id/receive` (409 si ya no está pendiente).

**Pantalla `/traslados/ubicacion` (menú Traslados → Ubicación):** pestaña **Enviar** (buscar o escanear el VIN, elegir la ubicación de
destino entre las de su bodega, box opcional, datos de transporte opcionales) y pestaña **Por recibir** (lo pendiente, filtrable por
destino y VIN, con observaciones opcionales al confirmar y resalte de lo que lleva 2 o más días sin confirmarse) y pestaña **Historial**
(todos los traslados, en cualquier estado, filtrables por estado, ubicación como origen o destino y VIN; muestra los 200 más recientes). **No hay
tabla aparte para el historial:** son las mismas filas de `vehicle_transfers`; cada paso además queda en `vehicle_events` y en el historial
del ingreso se lee «Traslado: TENJO → PARQUEADERO» (el evento trae `fromLocationName`).

**Pendiente:** traslado entre bodegas, a taller y por solicitud; cancelar un traslado; catálogo de transportistas; migrar el
histórico del sistema anterior (los «en tránsito» viejos no se traerían como activos).

### vehicles (vehículos en inventario)
Vehículos del inventario, copiados del DMS. Se identifican por el **VIN**.
**Estado (2026-12-18): la tabla existe, pero ya NO recibe datos del DMS.** Desde esta fecha los vehículos del DMS
entran al buzón [`dms_vehicle_arrivals`](#dms_vehicle_arrivals-buzón-de-entrada-de-vehículos) y `vehicles` se llenará
cuando exista la recepción. Hoy está **vacía** (se borraron los 10 vehículos de prueba `SEED…`). Se rediseñará: ver
[`propuesta-vin.dbml`](propuesta-vin.dbml).

> **La vista solo muestra el mes en curso** (dato del equipo; no podemos ver su definición). Por eso un vehículo que deja de aparecer **no** significa que haya salido del inventario: Gestyx solo crea y actualiza vehículos, **nunca los borra ni los marca como salidos**. Una vista vacía o más corta tampoco borra nada. Saber qué vehículos siguen en stock requerirá otra fuente.

Origen en el DMS: la vista `v_an_pdiinventarios` (21 columnas; no tenemos permiso para ver su definición).

| Columna de Gestyx | Columna del DMS | Notas |
|---|---|---|
| `vin` (único) | `VIN` | Se recorta y se pasa a mayúsculas. Las filas sin VIN se ignoran. Si un VIN viene repetido gana la última fila |
| `engine_number` | `NUMERO_MOTOR` | |
| `plate` | `PLACA` | |
| `brand_code`, `brand` | `CODIGO_MARCA`, `MARCA` | |
| `model_code`, `model`, `model_year` | `CODIGO_MODELO`, `MODELO`, `YEARMOD` | |
| `mileage` | `KILOMETRAJE` | |
| `color_code`, `color` | `CODIGO_COLOR`, `COLOR` | |
| `warehouse_id` | `CODIGO_BODEGA` | FK a `warehouses`. Nulo si Gestyx aún no tiene esa bodega |
| `location_id` | `CODIGO_UBICACION` | FK a `locations`. Nulo si no existe o el DMS no la trae |
| `box_id` | — | Solo de Gestyx (ver `boxes`) |
| `synced_at`, `created_at`, `updated_at` | — | Los de siempre |

**Columnas del DMS que no se copian todavía** (hay que ver datos reales para saber qué significan): `CODIGO_FAMILIA`,
`FAMILIA`, `YEARFAB`, `TIPO`, `VE_DFECMOD` (todas `varchar(1)` no nulas, parecen indicadores), `FECHA_COMPRA`
(texto `nvarchar(4000)`, formato desconocido), `BODEGA` y `UBICACION` (son los nombres; ya tenemos las tablas).

Reglas: `VehicleSyncService` y `POST /api/vehicles/sync` **se eliminaron** (2026-12-18); los vehículos del DMS los
copia ahora `SyncArrivalsUseCase` al buzón. Siguen vigentes los endpoints de lectura `GET /api/vehicles`
(`warehouseId`, `locationId`, `search` por VIN/placa/motor, `limit` por defecto 100 y máximo 500) y
`GET /api/vehicles/:id`, y `PATCH /api/vehicles/:id/box`. El mapeo de columnas de arriba es el que usa ahora el
buzón (con `warehouse_dms_id` y `location_dms_code` en vez de las FK).

## Cómo está ordenado el código (`libs/inventory/api/src/lib/`)
```
warehouses/   bodegas:     entidad, mapper, servicio, controlador de lectura
locations/    ubicaciones: ídem
boxes/        box dentro de una ubicación (solo de Gestyx, no viene del DMS; con DTOs porque se crean aquí)
vehicles/     vehículos:   ídem (ya no se sincronizan desde el DMS; ver arrivals/)
arrivals/     buzón de entrada de vehículos. Primer módulo con capas (versión ligera de hexagonal):
  domain/         reglas puras, con pruebas: VIN, estados, huella, qué hacer con cada vehículo
  application/    casos de uso (sincronizar y listar) y puertos (ArrivalRepository, VehicleSource)
  infrastructure/ entidad, repositorio de TypeORM, mapper y controlador de lectura
dms/          todo lo que toca el DMS, también separado por tema:
  warehouses/   puerto warehouse-source, adaptadores (sql-server-* y fake-*), servicio y controlador de sync
  locations/    ídem para ubicaciones
  vehicles/     adaptadores de VehicleSource (sql-server-* y fake-*) y POST /arrivals/sync
  (raíz)        dms-http-error.ts (errores → HTTP) y sync-runs.controller.ts (GET /sync-runs/latest)
api-inventory.module.ts   une las dos partes y elige el adaptador con DMS_PROVIDER
```
Regla: **las carpetas de negocio no conocen `dms/`; `dms/` sí conoce a las de negocio.** Así, cambiar de ERP o de
base de datos solo toca `dms/`, y si hiciera falta se puede sacar a su propia librería. Entre las carpetas de negocio
solo hay claves foráneas (ubicación → bodega; vehículo → ubicación y bodega). Se decidió no separar bodegas,
ubicaciones y vehículos en librerías distintas: son una sola área de negocio y esas relaciones obligarían a
dependencias entre librerías. Los endpoints `POST .../sync` están en `dms/` pero comparten la ruta con el controlador
de lectura (`/api/warehouses/sync`, `/api/locations/sync`, `/api/arrivals/sync`).
`arrivals/` es el primer módulo con capas y **no importa nada de `dms/`**: su puerto `VehicleSource` vive en
`arrivals/application/` y los adaptadores de `dms/vehicles/` lo implementan (la regla se cumple). Bodegas, ubicaciones
y box siguen con el estilo plano de antes.

## Sincronizaciones: reglas comunes
- **No corren dos a la vez por recurso.** `SyncLockService` usa un *advisory lock* de Postgres (equivalente a `GET_LOCK`
  de MySQL; si el proceso muere, Postgres lo libera solo). Si ya hay una en curso: la API responde **409**
  `{ kind: 'busy' }` y la pantalla dice «Ya hay una sincronización en curso»; el cron salta ese paso sin error.
  No se anota nada en `sync_runs` para el intento rechazado.
- **Sin duplicados:** las tablas sincronizadas tienen índice único sobre su clave del DMS (`dms_id`; bodega + `dms_code`;
  `vin`) y se actualiza por esa clave, así que un reintento o una coincidencia no duplica.
- **Registro:** cada ejecución queda en `sync_runs` (quién la disparó, cuándo, cuántas filas, causa del error).
  `GET /api/sync-runs/latest` devuelve la última de cada recurso y la pantalla de bodegas la muestra
  («Bodegas · última 10:35 · 22 leídas · 0 nuevas · automática»).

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
| 2026-12-18 | Los vehículos del DMS entran a un buzón (`dms_vehicle_arrivals`), no directo a `vehicles` | El vehículo solo existe en Gestyx cuando alguien confirma que llegó; ahí empieza su trazabilidad |
| 2026-12-18 | El VIN es la clave del buzón y es único; el DMS no trae id propio | La vista no tiene identificador del vehículo. No se agrega nada en el DMS |
| 2026-12-18 | Un VIN que no mide 17 no se rechaza: queda en `needs_review` | Los datos anteriores tienen VIN de 18 y hasta 21 caracteres; se revisan a mano |
| 2026-12-18 | El estado va en un solo campo `status` (con `CHECK`), no en un boolean de revisión aparte | Evita combinaciones sin sentido y simplifica las bandejas |
| 2026-12-18 | Un arrival nunca se borra por dejar de aparecer en la vista | La vista solo muestra el mes en curso: no verlo no significa que salió |
| 2026-12-18 | Primer módulo con capas (`domain/application/infrastructure`), en versión ligera | Reglas comprobables sin base de datos; sirve de plantilla para los siguientes módulos |
| 2026-12-18 | Bodega y ubicación del buzón se guardan como códigos del DMS, sin FK | Un vehículo con una bodega que Gestyx aún no tiene entra igual |
| 2026-12-18 | Sin tabla de usuarios propia: quién recibe se anotará con el correo del login con Google | Mantener una base de usuarios aparte del servicio es muy pesado |
| 2026-12-18 | La guía de remisión irá en una tabla aparte (una guía, muchos VIN) | Hoy se sube una vez por cada VIN; así se sube una sola vez |
| 2026-12-18 | Un arrival está `registered` si y solo si tiene `vehicle_id` (`CHECK`) | Imposible que quede a medias: registrado sin vehículo, o con vehículo sin estar registrado |
| 2026-12-18 | La bodega no se guarda en `vehicle_receptions`: sale de la ubicación | Guardarla dos veces permitiría que no coincidan |
| 2026-12-18 | Doble recepción: regla de negocio + bloqueo de fila (`FOR UPDATE`) + `UNIQUE` como último recurso | Cada defensa cubre lo que la anterior no; probado con dos sesiones simultáneas |
| 2026-12-18 | El diario `vehicle_events` solo se agrega: un trigger rechaza `UPDATE`, `DELETE` y `TRUNCATE` | Un historial editable no es historial; no depende de la buena voluntad del código |
| 2026-12-18 | `vehicle_events` sin `metadata jsonb`, y `actor_email` en vez de `user_id` | Sin cajón sin forma; no hay tabla de usuarios |
| 2026-12-18 | Cambiar el box escribe evento solo si el box cambia, y bloquea la fila del vehículo | Sin eventos vacíos y con el "box anterior" fiable |
| 2026-12-18 | Un arrival `needs_review` (VIN de longitud distinta de 17) **sí se puede recibir**; la observación queda en el arrival y no se borra al registrar | Lo pidió el negocio: hay VIN reales de 18 a 21 caracteres y no deben quedar atascados. Sustituye la decisión anterior de bloquearlos |
| 2026-12-18 | Sin código de marca no se puede recibir | `vehicles.brand_code` es obligatorio |
| 2026-12-18 | Guía de remisión: tabla `delivery_notes` aparte, y `vehicle_receptions.delivery_note_id` opcional | Una guía, muchas recepciones: se registra y se sube una sola vez, no una por VIN como en el sistema antiguo |
| 2026-12-18 | Cada recepción se guarda al registrarla, pero el vehículo queda **oculto** hasta cerrar la tanda (`status` `in_progress` → `completed`) | Lo pidió el negocio: solo aparece al terminar el registro. Los vehículos sin recepción (anteriores a este flujo) siguen visibles: la regla oculta los que tienen una recepción abierta, no muestra solo los cerrados |
| 2026-12-18 | Una recepción abierta no se puede deshacer (opción A); se corrige después | El diario no se borra. La alternativa B (borrador, crear el vehículo al cerrar) permite cancelar pero cambia todo el flujo; se revisará con datos reales |
| 2026-12-18 | La guía es **opcional**; la validación va en la pantalla, no en la base | Muchas recepciones llegan sin guía. Toda tanda se puede cerrar sin guía |
| 2026-12-18 | El archivo de la guía se guarda en S3 recién al cerrar la tanda; una guía por tanda por ahora | Decisión del negocio; varias guías por tanda no están contempladas |
| 2026-12-18 | El QR trae solo el VIN en texto | Aclarado por el negocio |
| 2026-12-18 | El número de guía es único, normalizado (sin espacios, mayúsculas). **Confirmado por el negocio** | Evita registrar la misma guía dos veces. Si dos emisores repitieran número, habría que ampliar la clave |
| 2026-12-18 | Los archivos de las guías irán a un almacenamiento S3 con SeaweedFS. Cómo se comunica el servicio con él **no se define aún** | `delivery_notes.file_key` es solo la referencia; no se construye la subida hasta decidirlo |

## Pendiente / no sabemos aún
- **Al poner en producción:** quitar `obtenerInventario.js` de `motordms.bat` (sistema anterior). Si no, los dos procesos
  cargarían los mismos vehículos (el `UNIQUE(vin)` evita duplicados, pero se mantendría la carga doble).
- **Vehículos:** la vista del DMS de pruebas está vacía; falta validar con datos reales el significado de las
  columnas no copiadas, el formato de `FECHA_COMPRA` y si un VIN puede aparecer más de una vez.
- **Recepción de vehículos:** el backend y la **pantalla móvil** están hechos (ver «Pantalla de ingreso» abajo). Quedan
  fuera las pantallas de recepción **por guía** con VIN esperados y diferencias (mockups de logística,
  `Gestyx — Mockups.pdf`, páginas 15 a 18 y 20), porque aquí no hay lista de VIN esperados.
- **Inspección** (accesorios, daños, fotos): sin construir. Las fotos esperan lo de SeaweedFS.
- **Anular una recepción** (sin borrar): no existe.
- **OCR de la guía:** sin construir.
- **Descartar un arrival** (por ejemplo un VIN que es un error del DMS) y corregir un VIN: sin construir. Un arrival en
  `needs_review` ya se puede recibir tal cual, con su observación.
- **Guía de remisión:** la tabla existe; los archivos irán a S3 con SeaweedFS (la comunicación con él está sin definir); faltan los endpoints (crear guía,
  adjuntar recepciones a una guía, elegir guía al recibir) y la pantalla.
- **Trazabilidad:** `vehicle_events` existe con `received` y `box_changed`. Faltan los demás eventos (traslado entre ubicaciones, venta...) cuando existan esas operaciones, y una pantalla que muestre el diario.
- **«Mes en curso» de la vista:** no sabemos si se mide por fecha de compra o por otra. No bloquea el trabajo, pero
  conviene preguntarlo al dueño del DMS. La vista tiene 21 columnas y hoy solo se leen 13 (ver `vehicles`).
- **Box:** la sincronización/escritura hacia el DMS (fase B) no está diseñada; confirmar si algún día el DMS conocerá los box.
- Valorar **desactivar** las ubicaciones que desaparezcan del DMS (hoy no se hace, igual que en bodegas).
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
- 2026-12-14: tabla `locations` (migración `AddLocations`), sincronización de ubicaciones desde el DMS real,
  `DmsClient` con parámetros, endpoints `GET /api/locations` y `POST /api/locations/sync`. El comando del cron
  pasó a llamarse `sync:catalogs` y sincroniza bodegas y luego ubicaciones.
- 2026-12-14: tabla `vehicles` (migración `AddVehicles`), sincronización desde la vista `v_an_pdiinventarios`,
  endpoints `GET /api/vehicles`, `GET /api/vehicles/:id` y `POST /api/vehicles/sync`. Probada con datos
  inventados porque la vista está vacía en el DMS de pruebas.
- 2026-12-14: candado por recurso (`SyncLockService`, 409 si ya hay una corriendo), `GET /api/sync-runs/latest` y resumen de
  la última sincronización en pantalla. Se quitó `in_stock` de `vehicles` porque la vista solo muestra el mes en curso.
- 2026-12-17: tabla `boxes` y columna `vehicles.box_id` (migración `AddBoxes`), endpoints `/api/boxes` y
  `PATCH /api/vehicles/:id/box`, y diálogo de box en la pantalla de ubicaciones (con «Nuevo box»: Enter guarda y deja listo el siguiente nombre; la lista se ordena en orden natural, Box 2 antes que Box 10). Los box son solo de Gestyx.
- 2026-12-17: se **borró** todo el ingreso vehicular (migraciones `AddVehicleRegistration`, `AddVehicleIntakes` y
  `AddIntakeDetails` deshechas; tablas `vehicle_events`, `vehicle_intakes`, `vehicle_intake_checks`, `vehicle_observations`
  y `vehicle_photos`; columnas `is_registered` y `registered_at`; sus pantallas y endpoints) para rehacerlo desde cero,
  paso a paso. Respaldo del trabajo anterior fuera del repo: `~/Escritorio/respaldo-ingreso/`.
- 2026-12-18: buzón de entrada de vehículos: tabla `dms_vehicle_arrivals` (migración `AddDmsVehicleArrivals`),
  `SyncArrivalsUseCase` (reemplaza a `VehicleSyncService`), `GET /api/arrivals` y `POST /api/arrivals/sync`. Primer
  módulo con capas, con pruebas del dominio. Los vehículos de prueba `SEED…` se borraron de `vehicles`. Recurso de
  `sync_runs`: `vehicle-arrivals` (antes `vehicles`). Diseño de lo que sigue en `propuesta-vin.dbml`.
- 2026-12-18: tabla `vehicle_receptions` y columna `dms_vehicle_arrivals.vehicle_id` con su `CHECK` (migración
  `AddVehicleReceptions`); reglas de recepción en el dominio (`checkReception`, con pruebas). Falta el caso de uso y
  el endpoint.
- 2026-12-18: caso de uso `RegisterVehicleReceptionUseCase` y `POST /api/arrivals/:id/reception`. Una sola transacción
  con el arrival bloqueado (`FOR UPDATE`): crea vehículo y recepción y marca el arrival `registered`. 15 pruebas
  unitarias nuevas (39 en total) y prueba real por HTTP: los 11 rechazos/validaciones responden con el código esperado
  sin escribir nada, y 5 recepciones simultáneas del mismo VIN dieron 1 × 201 y 4 × 409, con 1 vehículo y 1 recepción.
- 2026-12-18: tabla `vehicle_events` (migración `AddVehicleEvents`, con trigger que impide editar y borrar). La recepción
  escribe `received` y `PATCH /api/vehicles/:id/box` escribe `box_changed`; lectura en `GET /api/vehicles/:id/events`.
  Probado por HTTP: recibir + mover + repetir mismo box + quitar box + box inexistente dejó exactamente 3 eventos.
- 2026-12-18: un arrival `needs_review` ya se puede recibir (regla `canReceive`); el motivo de rechazo
  `arrival_not_pending` pasó a `arrival_not_receivable` (solo `registered` y `discarded`) y ya no se borra `review_reason`
  al registrar. Tabla `delivery_notes` y columna `vehicle_receptions.delivery_note_id` (migración `AddDeliveryNotes`).
- 2026-12-18: estado de la recepción (`in_progress` / `completed`, `completed_at`; migración `AddReceptionStatus`). Los
  vehículos con una recepción abierta se ocultan de `GET /api/vehicles`. Nuevos: `POST /api/receptions/complete` (cierra la
  tanda y vincula la guía opcional), `GET /api/receptions` y `GET /api/arrivals?status=receivable`. 17 pruebas unitarias
  nuevas (57 en total). Probado por HTTP: ocultar y mostrar, guía con número normalizado, sin guía, guía reutilizada,
  validaciones y dos cierres simultáneos de la misma tanda (200 + 409, una sola guía).
- 2026-12-18: pantalla móvil `Ingreso de vehículos` (`/inventario/ingreso`) con escáner `@zxing`, textos centralizados y
  paso de guía. 27 pruebas del front (`web-inventory`). Probada en un navegador con viewport de celular (390×844, táctil)
  contra la API real, con cámara simulada: 23 comprobaciones (flujo completo de varios vehículos, VIN con observación,
  kilometraje inválido, guía con foto, cierre, escáner, vehículos visibles en la API, sin errores de consola). No se
  probó con una cámara ni un QR reales ni en un celular físico.
- 2026-12-18: versión de PC de «Ingreso de vehículos» (lista con tarjetas, filtros y panel de registro), a partir de los
  mockups de `Documentos/mockups/pantallas`; endpoints `GET /api/receptions` con fechas y estado `all`, y
  `GET /api/receptions/summary`. Seed `apps/api/src/database/seeds/arrivals.sql` con 10 llegadas de prueba.
  Pruebas: 49 del front, y las del backend; capturas a 1440, 1100 y 390 px. No se probó en un navegador real fuera de
  Chrome headless.
- 2026-12-18: «Nuevo ingreso vehicular» pasa a pantalla completa con stepper (`/inventario/ingreso/nuevo`), tanda armada
  primero y guía por vehículo; se retiró el panel lateral y el flujo antiguo (`VehicleReceptionPage`). Backend: el
  registro acepta `deliveryNoteNumber` y cerrar la tanda sin número conserva la guía existente. Lista: tabla responsiva,
  paginación, marca y bodega con casillas y fechas desde 2015. Probado en Chrome sin pantalla (PC 1440 px y celular
  390 px) contra una base desechable, con 29 comprobaciones del recorrido completo; 72 pruebas del front.
- 2026-12-18: checklist de ingreso (JSON en `vehicle_receptions.checklist`, 12 puntos fijos) como pestaña del paso 2; la
  guía pasa al paso 3, una por tanda. 33 comprobaciones en Chrome sin pantalla (PC y celular) contra una base desechable.
- 2026-12-18: el paso 3 valida la guía: OCR de la foto, VIN comparados con la tanda (ni uno más ni uno menos) en el front y
  en el servidor. Probado con OCR real en Chrome sin pantalla: 44 comprobaciones (PC y celular).
