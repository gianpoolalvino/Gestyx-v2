import { MAX_PDF_BYTES, MAX_PHOTO_BYTES } from '@gestyx/contracts-files';

const megas = (bytes: number) => (bytes / 1024 / 1024).toFixed(1).replace('.0', '');

/** La alerta a mostrar si el archivo pasa el tope (2 MB las imágenes, 5 MB los PDF); null si está dentro. */
export function fileSizeAlert(file: File): string | null {
  const max = file.type === 'application/pdf' ? MAX_PDF_BYTES : MAX_PHOTO_BYTES;
  return file.size > max ? `«${file.name}» pesa ${megas(file.size)} MB. El peso máximo es de ${megas(max)} MB.` : null;
}
