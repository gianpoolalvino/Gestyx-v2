import { Injectable } from '@angular/core';

/**
 * Deja la foto lista para subir: la reduce y la vuelve a dibujar como WebP. Al redibujarla se pierden los metadatos
 * del celular (incluida la ubicación GPS). Si el navegador no sabe crear WebP, usa JPEG.
 */
@Injectable({ providedIn: 'root' })
export class PhotoPreparer {
  async prepare(file: Blob, maxSide = 1600): Promise<Blob> {
    const image = await createImageBitmap(file);
    try {
      const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      const context = canvas.getContext('2d');
      if (!context) {
        throw new Error('No se pudo preparar la foto');
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const encode = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.82));
      const webp = await encode('image/webp');
      const result = webp?.type === 'image/webp' ? webp : await encode('image/jpeg');
      if (!result) {
        throw new Error('No se pudo preparar la foto');
      }
      return result;
    } finally {
      image.close();
    }
  }
}
