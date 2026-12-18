import { Injectable } from '@angular/core';
import { extractVins } from './guide-check';

/** Por qué no se pudo leer la guía automáticamente. */
export type GuideReadFailure = 'pdf_unsupported' | 'read_failed';

export class GuideReadError extends Error {
  constructor(readonly reason: GuideReadFailure) {
    super(reason);
    this.name = 'GuideReadError';
  }
}

/**
 * Lee con OCR la foto de una guía y devuelve los VIN que encuentra. Todo ocurre en el navegador (la foto no sale de la
 * pantalla). `tesseract.js` se descarga solo la primera vez que se usa, y su motor y su idioma se sirven desde la propia
 * app (`/tesseract`, copiados en `apps/web/project.json`): no se llama a ningún sitio externo.
 */
@Injectable({ providedIn: 'root' })
export class GuideReader {
  /** Los VIN que figuran en la foto de la guía. `onProgress` recibe de 0 a 1. */
  async readVins(file: File, onProgress: (fraction: number) => void = () => undefined): Promise<string[]> {
    if (file.type === 'application/pdf') {
      // Aún no hay cómo convertir un PDF en imagen para leerlo.
      throw new GuideReadError('pdf_unsupported');
    }
    try {
      // tesseract.js es un módulo CommonJS: según el empaquetador, sus funciones llegan sueltas o dentro de `default`.
      type Tesseract = typeof import('tesseract.js');
      const loaded = (await import('tesseract.js')) as unknown as Partial<Tesseract> & { default?: Tesseract };
      const { createWorker } = (loaded.createWorker ? loaded : loaded.default) as Tesseract;
      const worker = await createWorker('eng', 1, {
        workerPath: '/tesseract/worker.min.js',
        corePath: '/tesseract/core',
        langPath: '/tesseract/lang',
        logger: (message) => {
          if (message.status === 'recognizing text') {
            onProgress(message.progress);
          }
        },
      });
      try {
        const result = await worker.recognize(file);
        return extractVins(result.data.text);
      } finally {
        await worker.terminate();
      }
    } catch (error) {
      // La pantalla solo avisa que no se pudo; la causa real queda en la consola para quien soporte la app.
      console.error('No se pudo leer la guía con OCR', error);
      throw new GuideReadError('read_failed');
    }
  }
}
