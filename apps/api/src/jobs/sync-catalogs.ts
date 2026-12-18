/**
 * Comando de la sincronización programada del DMS: bodegas, luego ubicaciones y por último los vehículos, que van al buzón de entrada (lo ejecuta el cron).
 *
 * No levanta el servidor web: arranca Nest sin HTTP, sincroniza una vez y termina.
 * Código de salida: 0 = bien, 1 = falló (el cron, o Cloud Scheduler, lo usa para saber si hubo un problema).
 * El detalle de cada ejecución queda en la tabla `sync_runs` (con `triggered_by = scheduled`) y en el log.
 */
import 'reflect-metadata';
import { INestApplicationContext, Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { SyncAlreadyRunningError } from '@gestyx/api-dms';
import { LocationSyncService, SyncArrivalsUseCase, WarehouseSyncService } from '@gestyx/api-inventory';
import { AppModule } from '../app/app.module';

async function runStep(logger: Logger, name: string, step: () => Promise<unknown>): Promise<void> {
  try {
    await step();
  } catch (error) {
    if (error instanceof SyncAlreadyRunningError) {
      logger.warn(`Se omite la sincronización de ${name}: ya hay otra en curso.`);
      return;
    }
    throw error;
  }
}

async function main(): Promise<number> {
  const logger = new Logger('SyncJob');
  let app: INestApplicationContext | undefined;
  try {
    app = await NestFactory.createApplicationContext(AppModule);
    // Orden: las ubicaciones dependen de las bodegas. Los vehículos van al buzón y solo guardan los códigos del DMS.
    // Si un paso falla se lanza el error y no se intentan los siguientes.
    // Si alguien ya está sincronizando ese recurso (por ejemplo, con el botón), se salta ese paso sin error.
    await runStep(logger, 'bodegas', () => app!.get(WarehouseSyncService).sync('scheduled'));
    await runStep(logger, 'ubicaciones', () => app!.get(LocationSyncService).sync('scheduled'));
    await runStep(logger, 'llegadas de vehículos', () => app!.get(SyncArrivalsUseCase).sync('scheduled'));
    return 0;
  } catch (error) {
    // Si falló la sincronización, SyncRunService ya la anotó en `sync_runs`.
    // Si ni siquiera arrancó (por ejemplo, Postgres caído), este log es el único rastro.
    const message = error instanceof Error ? error.message : String(error);
    logger.error(`La sincronización programada de catálogos terminó con error: ${message}`);
    return 1;
  } finally {
    // Cierra las conexiones (Postgres y DMS); sin esto el proceso podría quedarse colgado.
    await app?.close();
  }
}

main().then((code) => process.exit(code));
