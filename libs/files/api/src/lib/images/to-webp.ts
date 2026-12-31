// sharp es CommonJS pero sus tipos se declaran como módulo ES: se carga con require para que funcione en la API y en Jest.
const sharp: typeof import('sharp').default = require('sharp');

/** Peso al que se intenta llevar cada foto, para que todas pesen parecido venga de donde venga. */
export const TARGET_BYTES = 300 * 1024;

export interface WebpProfile {
    targetBytes: number;
    attempts: readonly { side: number; quality: number }[];
}

// De mejor a peor: primero baja la calidad y, si aún pesa mucho, también el tamaño.
const ATTEMPTS = [
    { side: 1600, quality: 80 },
    { side: 1600, quality: 70 },
    { side: 1600, quality: 60 },
    { side: 1280, quality: 60 },
    { side: 1024, quality: 55 },
];

/** Foto corriente. */
export const PHOTO_IMAGE: WebpProfile = { targetBytes: TARGET_BYTES, attempts: ATTEMPTS };

/** Documento con texto pequeño (una guía con sus VIN): más resolución y más peso. */
export const DOCUMENT_IMAGE: WebpProfile = {
    targetBytes: 500 * 1024,
    attempts: [
        { side: 2400, quality: 85 },
        { side: 2400, quality: 72 },
        { side: 2000, quality: 72 },
        { side: 1600, quality: 70 },
    ],
};

/**
 * Convierte la foto a WebP, sea cual sea el equipo que la envió. Respeta la orientación del celular, la reduce hasta
 * acercarse a `TARGET_BYTES` y descarta los metadatos (incluida la ubicación GPS). Lanza un error si el archivo está
 * dañado o es desmesurado. Una foto que ni al mínimo baja del objetivo se guarda con el último intento.
 */
export async function toWebp(data: Buffer, profile: WebpProfile = PHOTO_IMAGE): Promise<Buffer> {
    let result = data;
    for (const { side, quality } of profile.attempts) {
        result = await sharp(data, { limitInputPixels: 40_000_000 })
            .rotate()
            .resize({ width: side, height: side, fit: 'inside', withoutEnlargement: true })
            .webp({ quality })
            .toBuffer();
        if (result.length <= profile.targetBytes) {
            break;
        }
    }
    return result;
}
