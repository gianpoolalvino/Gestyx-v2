import { Injectable } from '@nestjs/common';
import { DmsClient } from '@gestyx/api-dms';
import { DmsLocation, LocationSource } from './location-source';

/** Fila tal como viene del DMS. Estos nombres no salen de esta clase. */
interface DmsLocationRow {
    bodega: number;
    ubicacion: string;
    descripcion: string | null;
}

@Injectable()
export class SqlServerLocationSource implements LocationSource {
    constructor(private readonly dms: DmsClient) {}

    async fetchLocations(warehouseDmsId?: string): Promise<DmsLocation[]> {
        const rows = warehouseDmsId
            ? await this.dms.query<DmsLocationRow>(
                  'SELECT bodega, ubicacion, descripcion FROM bodegas_ubicacion WHERE bodega = @bodega ORDER BY ubicacion',
                  { bodega: Number(warehouseDmsId) },
              )
            : await this.dms.query<DmsLocationRow>(
                  `SELECT bu.bodega, bu.ubicacion, bu.descripcion
                   FROM bodegas_ubicacion bu
                   JOIN bodegas b ON b.bodega = bu.bodega
                   WHERE b.es_bod_vehiculos = 1
                   ORDER BY bu.bodega, bu.ubicacion`,
              );
        return rows.map((row) => ({
            warehouseDmsId: String(row.bodega),
            dmsCode: String(row.ubicacion).trim(),
            name: (row.descripcion ?? '').trim(),
        }));
    }
}
