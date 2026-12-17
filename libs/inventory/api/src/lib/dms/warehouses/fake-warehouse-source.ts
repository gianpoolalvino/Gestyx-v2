import { Injectable } from '@nestjs/common';
import { DmsWarehouse, WarehouseSource } from './warehouse-source';

@Injectable()
export class FakeWarehouseSource implements WarehouseSource {
    async fetchWarehouses(): Promise<DmsWarehouse[]> {
        return [
            { dmsId: '1', name: 'Warehouse 1' },
            { dmsId: '2', name: 'Warehouse 2' },
            { dmsId: '3', name: 'Warehouse 3' },
        ];
    }
}