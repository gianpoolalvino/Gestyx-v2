import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ConnectionPool } from 'mssql';

@Injectable()
export class DmsClient implements OnModuleDestroy {
    private readonly logger = new Logger(DmsClient.name);
    private pool: ConnectionPool | null = null;

    constructor(private readonly config: ConfigService) {}

    /** Solo lectura: rechaza todo lo que no sea un SELECT. */
    async query<T>(text: string): Promise<T[]> {
        if (!/^\s*select\s/i.test(text)) {
            throw new Error('DmsClient solo permite consultas SELECT');
        }
        const pool = await this.getPool();
        const result = await pool.request().query<T>(text);
        return result.recordset;
    }

    async onModuleDestroy(): Promise<void> {
        await this.pool?.close();
    }

    private async getPool(): Promise<ConnectionPool> {
        if (this.pool?.connected) {
            return this.pool;
        }
        this.pool = await new ConnectionPool({
            server: this.config.getOrThrow<string>('DMS_HOST'),
            port: Number(this.config.getOrThrow('DMS_PORT')),
            database: this.config.getOrThrow<string>('DMS_DATABASE'),
            user: this.config.getOrThrow<string>('DMS_USER'),
            password: this.config.getOrThrow<string>('DMS_PASSWORD'),
            options: {
                encrypt: true,
                trustServerCertificate: this.config.get('DMS_TRUST_SERVER_CERTIFICATE') === 'true',
            },
            connectionTimeout: 10000,
            requestTimeout: 30000,
        }).connect();
        this.logger.log('Conectado al DMS');
        return this.pool;
    }
}