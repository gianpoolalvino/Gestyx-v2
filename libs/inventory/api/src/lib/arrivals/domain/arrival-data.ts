/** Los datos de un vehículo tal como los muestra el DMS. Es lo que se guarda en el buzón. */
export interface ArrivalData {
    vin: string;
    engineNumber: string | null;
    plate: string | null;
    brandCode: string | null;
    brand: string | null;
    modelCode: string | null;
    model: string | null;
    modelYear: number | null;
    mileage: number | null;
    colorCode: string | null;
    color: string | null;
    warehouseDmsId: string | null;
    locationDmsCode: string | null;
}
