import { Injectable } from '@nestjs/common';
import { DmsClient } from '@gestyx/api-dms';
import { DmsWarehouse, WarehouseSource } from './warehouse-source';

/** Fila tal como viene del DMS. Estos nombres no salen de esta clase. */
interface DmsWarehouseRow {
    bodega: number;
    descripcion: string | null;
}

@Injectable()
export class SqlServerWarehouseSource implements WarehouseSource {
    constructor(private readonly dms: DmsClient) {}

    async fetchWarehouses(): Promise<DmsWarehouse[]> {
        const rows = await this.dms.query<DmsWarehouseRow>(
            'SELECT bodega, descripcion FROM bodegas WHERE es_bod_vehiculos = 1 ORDER BY bodega',
        );
        return rows.map((row) => ({
            dmsId: String(row.bodega),
            name: (row.descripcion ?? '').trim(),
        }));
    }
}