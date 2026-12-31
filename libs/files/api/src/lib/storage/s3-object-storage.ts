import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { ObjectStorage, StorageNotConfiguredError } from './object-storage';

/**
 * Almacenamiento S3 (SeaweedFS). Nest crea un solo objeto por aplicación (alcance por defecto), así que hay un solo
 * S3Client sin necesidad de un singleton escrito a mano. El cliente se crea al primer uso: sin S3 la API igual arranca.
 */
@Injectable()
export class S3ObjectStorage extends ObjectStorage {
    private connection?: { client: S3Client; bucket: string };

    constructor(private readonly config: ConfigService) {
        super();
    }

    async put(key: string, body: Buffer, contentType: string): Promise<void> {
        const { client, bucket } = this.connect();
        await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType }));
    }

    async get(key: string): Promise<Uint8Array> {
        const { client, bucket } = this.connect();
        const result = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
        if (!result.Body) {
            throw new Error('El almacenamiento devolvió un archivo vacío');
        }
        return result.Body.transformToByteArray();
    }

    async delete(key: string): Promise<void> {
        const { client, bucket } = this.connect();
        await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    }

    private connect(): { client: S3Client; bucket: string } {
        if (this.connection) {
            return this.connection;
        }
        const [endpoint, accessKeyId, secretAccessKey, bucket] = ['S3_ENDPOINT', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY', 'S3_BUCKET'].map((name) => this.config.get<string>(name));
        if (!endpoint || !accessKeyId || !secretAccessKey || !bucket) {
            throw new StorageNotConfiguredError('Falta configurar S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY o S3_BUCKET');
        }
        const client = new S3Client({
            endpoint,
            region: this.config.get<string>('S3_REGION') || 'us-east-1',
            forcePathStyle: true, // SeaweedFS no usa el bucket como subdominio
            credentials: { accessKeyId, secretAccessKey },
            requestChecksumCalculation: 'WHEN_REQUIRED',
            responseChecksumValidation: 'WHEN_REQUIRED',
        });
        this.connection = { client, bucket };
        return this.connection;
    }
}
