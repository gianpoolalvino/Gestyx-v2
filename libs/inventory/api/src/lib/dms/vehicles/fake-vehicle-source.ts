import { Injectable } from '@nestjs/common';
import { DmsVehicle, VehicleSource } from '../../arrivals/application/vehicle-source';

@Injectable()
export class FakeVehicleSource implements VehicleSource {
    async fetchVehicles(): Promise<DmsVehicle[]> {
        return [
            { vin: '9BWZZZ377VT004251', engineNumber: 'EN-1001', plate: null, brandCode: '10', brand: 'MARCA A', modelCode: 'A1', model: 'SEDAN 1.6', modelYear: 2026, mileage: 12, colorCode: 'BL', color: 'BLANCO', warehouseDmsId: '1', locationDmsCode: '1' },
            { vin: '9BWZZZ377VT004252', engineNumber: 'EN-1002', plate: 'ABC123', brandCode: '10', brand: 'MARCA A', modelCode: 'A2', model: 'SUV 2.0', modelYear: 2025, mileage: 8450, colorCode: 'NE', color: 'NEGRO', warehouseDmsId: '2', locationDmsCode: '2' },
            { vin: '9BWZZZ377VT004253', engineNumber: null, plate: null, brandCode: '20', brand: 'MARCA B', modelCode: null, model: null, modelYear: null, mileage: null, colorCode: null, color: null, warehouseDmsId: '3', locationDmsCode: null },
        ];
    }
}
