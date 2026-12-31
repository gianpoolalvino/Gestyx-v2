import { BadRequestException, Injectable, Logger, PayloadTooLargeException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { MAX_PDF_BYTES, MAX_PHOTO_BYTES } from '@gestyx/contracts-files';
import { buildFileKey } from './file-key';
import { detectImageType } from './images/image-type';
import { toWebp, WebpProfile } from './images/to-webp';
import { ObjectStorage } from './storage/object-storage';

export interface SaveFileOptions {
    folder: readonly string[];
    suffix?: string | number;
    /** Cuánto comprimir las imágenes. */
    profile?: WebpProfile;
}

export interface StoredFile {
    key: string;
    mime: string;
    size: number;
}

/** La puerta de entrada del dominio de archivos: los demás dominios solo usan esto. No sabe qué representa un archivo. */
@Injectable()
export class FilesService {
    private readonly logger = new Logger(FilesService.name);

    constructor(
        private readonly storage: ObjectStorage,
        private readonly config: ConfigService,
    ) {}

    /** Guarda una imagen JPEG o WebP, convertida a WebP. */
    async saveImage(data: Buffer, options: SaveFileOptions): Promise<StoredFile> {
        if (!detectImageType(data)) {
            throw new BadRequestException('El archivo debe ser una imagen WebP o JPEG');
        }
        if (data.length > MAX_PHOTO_BYTES) {
            throw new PayloadTooLargeException('La imagen supera el máximo de 2 MB');
        }
        const webp = await toWebp(data, options.profile).catch(() => {
            throw new BadRequestException('La imagen está dañada o es demasiado grande');
        });
        return this.store(webp, 'image/webp', 'webp', options);
    }

    /** Como `saveImage`, pero un PDF se guarda tal cual. Se decide por el contenido, no por el nombre. */
    async saveDocument(data: Buffer, options: SaveFileOptions): Promise<StoredFile> {
        if (data.toString('ascii', 0, 5) !== '%PDF-') {
            return this.saveImage(data, options);
        }
        if (data.length > MAX_PDF_BYTES) {
            throw new PayloadTooLargeException('El PDF supera el máximo de 5 MB');
        }
        return this.store(data, 'application/pdf', 'pdf', options);
    }

    read(key: string): Promise<Uint8Array> {
        return this.fromStorage(() => this.storage.get(key));
    }

    /** Para deshacer una subida. No lanza: si falla, queda anotado en el log. */
    async discard(key: string): Promise<void> {
        await this.storage.delete(key).catch(() => this.logger.error(`Quedó un archivo sin registro: ${key}`));
    }

    private async store(body: Buffer, mime: string, extension: 'webp' | 'pdf', options: SaveFileOptions): Promise<StoredFile> {
        const key = buildFileKey({
            prefix: this.config.get<string>('S3_PREFIX') || 'gestyx',
            timeZone: this.config.get<string>('APP_TIMEZONE') || 'America/Bogota',
            folder: options.folder,
            suffix: options.suffix,
            id: randomUUID(),
            at: new Date(),
            extension,
        });
        await this.fromStorage(() => this.storage.put(key, body, mime));
        return { key, mime, size: body.length };
    }

    private async fromStorage<T>(work: () => Promise<T>): Promise<T> {
        try {
            return await work();
        } catch (error) {
            // El detalle queda en el log; al cliente no se le cuenta cómo es el almacenamiento.
            this.logger.error(`Fallo del almacenamiento: ${(error as Error).name}: ${(error as Error).message}`);
            throw new ServiceUnavailableException('El servicio de archivos no está disponible');
        }
    }
}
