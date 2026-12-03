/**
 * Comando de la sincronización programada de bodegas (lo ejecuta el cron).
 *
 * No levanta el servidor web: arranca Nest sin HTTP, sincroniza una vez y termina.
 * Código de salida: 0 = bien, 1 = falló (el cron, o Cloud Scheduler, lo usa para saber si hubo un problema).
 * El detalle de cada ejecución queda en la tabla `sync_runs` (con `triggered_by = scheduled`) y en el log.
 */
import 'reflect-metadata';
import { INestApplicationContext, Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { WarehouseSyncService } from '@gestyx/api-inventory';
import { AppModule } from '../app/app.module';

async function main(): Promise<number> {
  const logger = new Logger('SyncJob');
  let app: INestApplicationContext | undefined;
  try {
    app = await NestFactory.createApplicationContext(AppModule);
    await app.get(WarehouseSyncService).sync('scheduled');
    return 0;
  } catch (error) {
    // Si falló la sincronización, SyncRunService ya la anotó en `sync_runs`.
    // Si ni siquiera arrancó (por ejemplo, Postgres caído), este log es el único rastro.
    const message = error instanceof Error ? error.message : String(error);
    logger.error(`La sincronización programada de bodegas terminó con error: ${message}`);
    return 1;
  } finally {
    // Cierra las conexiones (Postgres y DMS); sin esto el proceso podría quedarse colgado.
    await app?.close();
  }
}

main().then((code) => process.exit(code));
