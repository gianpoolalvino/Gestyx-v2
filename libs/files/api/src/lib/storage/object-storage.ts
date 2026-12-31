/** Puerto de almacenamiento de archivos. El negocio depende de esto, no de S3 ni de SeaweedFS. */
export abstract class ObjectStorage {
    abstract put(key: string, body: Buffer, contentType: string): Promise<void>;
    abstract get(key: string): Promise<Uint8Array>;
    abstract delete(key: string): Promise<void>;
}

/** Falta la configuración S3_* en el entorno. */
export class StorageNotConfiguredError extends Error {}
