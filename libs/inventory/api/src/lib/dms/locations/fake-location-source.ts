import { Injectable } from '@nestjs/common';
import { DmsLocation, LocationSource } from './location-source';

@Injectable()
export class FakeLocationSource implements LocationSource {
    async fetchLocations(warehouseDmsId?: string): Promise<DmsLocation[]> {
        const all: DmsLocation[] = ['1', '2', '3'].flatMap((warehouseDmsId) => [
            { warehouseDmsId, dmsCode: '1', name: 'Parqueadero' },
            { warehouseDmsId, dmsCode: '2', name: 'Taller' },
        ]);
        return warehouseDmsId ? all.filter((l) => l.warehouseDmsId === warehouseDmsId) : all;
    }
}
