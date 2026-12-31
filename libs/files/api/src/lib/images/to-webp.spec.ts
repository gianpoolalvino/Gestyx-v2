// sharp es CommonJS pero sus tipos se declaran como módulo ES: se carga con require para que funcione en la API y en Jest.
const sharp: typeof import('sharp').default = require('sharp');
import { TARGET_BYTES, toWebp } from './to-webp';

describe('toWebp', () => {
    it('convierte un JPEG a WebP, lo reduce y le quita los metadatos', async () => {
        const jpeg = await sharp({ create: { width: 3000, height: 1500, channels: 3, background: '#c00' } })
            .withExif({ IFD0: { Copyright: 'dato privado' } })
            .jpeg()
            .toBuffer();

        const result = await sharp(await toWebp(jpeg)).metadata();

        expect(result.format).toBe('webp');
        expect([result.width, result.height]).toEqual([1600, 800]);
        expect(result.exif).toBeUndefined();
    });

    it('baja el peso de una foto con mucho detalle hasta el objetivo', async () => {
        // Degradado con grano: más difícil de comprimir que una foto plana.
        const pixels = Buffer.alloc(2400 * 1600 * 3);
        for (let i = 0; i < pixels.length; i++) {
            pixels[i] = ((i % 7200) / 30 + ((i * 7919) % 41)) & 0xff;
        }
        const jpeg = await sharp(pixels, { raw: { width: 2400, height: 1600, channels: 3 } }).jpeg({ quality: 95 }).toBuffer();

        const result = await toWebp(jpeg);

        expect(jpeg.length).toBeGreaterThan(TARGET_BYTES);
        expect(result.length).toBeLessThanOrEqual(TARGET_BYTES);
    });

    it('rechaza un archivo dañado', async () => {
        await expect(toWebp(Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x01]))).rejects.toThrow();
    });
});
