import { WarehouseEntity, LocationEntity, BoxEntity, VehicleEntity, VehicleEventEntity, DeliveryNoteEntity, DmsVehicleArrivalEntity, VehicleReceptionEntity, VehicleTransferEntity, RequestTypeEntity, VehicleRequestEntity, VehicleRequestItemEntity, VehicleRequestEventEntity, ReceptionPhotoEntity } from '@gestyx/api-inventory';
import { EmployeeEntity } from '@gestyx/api-employees';
import { SyncRunEntity } from '@gestyx/api-dms';

export const ENTITIES = [WarehouseEntity, LocationEntity, BoxEntity, VehicleEntity, VehicleEventEntity, DeliveryNoteEntity, DmsVehicleArrivalEntity, VehicleReceptionEntity, VehicleTransferEntity, RequestTypeEntity, VehicleRequestEntity, VehicleRequestItemEntity, VehicleRequestEventEntity, EmployeeEntity, SyncRunEntity, ReceptionPhotoEntity];
