# files — dominio de archivos

Guarda y devuelve archivos (SeaweedFS por su API S3). No sabe qué representa cada archivo: eso lo decide el dominio que lo usa.

| Librería | Qué tiene |
|---|---|
| `api` | `FilesService` (lo único que usan los demás), conexión S3, conversión a WebP, rutas |
| `contracts` | Límites de peso, comunes a web y API |
| `web` | Reducción de la foto en el navegador y alerta de peso |

Regla: `inventory` (u otro dominio) depende de `files`; `files` no depende de ningún dominio de negocio.

```ts
const file = await files.saveImage(data, { folder: ['ingresosvin', vin], suffix: 1 }); // { key, mime, size }
await files.read(file.key);
await files.discard(file.key); // para deshacer si falla la base de datos
```

Variables: `S3_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET`, `S3_PREFIX`, `APP_TIMEZONE`.
