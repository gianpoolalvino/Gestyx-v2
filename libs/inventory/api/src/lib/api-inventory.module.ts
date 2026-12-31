import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApiDmsModule, SyncRunEntity } from '@gestyx/api-dms';
import { FilesModule } from '@gestyx/api-files';
import { DeliveryNoteFilesController } from './delivery-notes/delivery-note-files.controller';
import { DeliveryNoteFilesService } from './delivery-notes/delivery-note-files.service';
import { ReceptionPhotoEntity } from './reception-photos/reception-photo.entity';
import { ReceptionPhotosController } from './reception-photos/reception-photos.controller';
import { ReceptionPhotosService } from './reception-photos/reception-photos.service';

// Negocio: lo que Gestyx sabe de bodegas, ubicaciones y vehículos.
import { WarehouseEntity } from './warehouses/warehouse.entity';
import { WarehousesController } from './warehouses/warehouses.controller';
import { WarehousesService } from './warehouses/warehouses.service';
import { LocationEntity } from './locations/location.entity';
import { LocationsController } from './locations/locations.controller';
import { LocationsService } from './locations/locations.service';
import { DeliveryNoteEntity } from './delivery-notes/delivery-note.entity';
import { VehicleEntity } from './vehicles/vehicle.entity';
import { VehicleEventEntity } from './vehicles/vehicle-event.entity';
import { ArrivalRepository } from './arrivals/application/arrival.repository';
import { CompleteReceptionsUseCase } from './arrivals/application/complete-receptions.use-case';
import { ListArrivalsUseCase } from './arrivals/application/list-arrivals.use-case';
import { ListReceptionsUseCase } from './arrivals/application/list-receptions.use-case';
import { UpdateReceptionUseCase } from './arrivals/application/update-reception.use-case';
import { ReceptionBatchRepository } from './arrivals/application/reception-batch.repository';
import { ReceptionRepository } from './arrivals/application/reception.repository';
import { RegisterVehicleReceptionUseCase } from './arrivals/application/register-vehicle-reception.use-case';
import { SyncArrivalsUseCase } from './arrivals/application/sync-arrivals.use-case';
import { ArrivalReceptionController } from './arrivals/infrastructure/arrival-reception.controller';
import { ArrivalsController } from './arrivals/infrastructure/arrivals.controller';
import { ReceptionsController } from './arrivals/infrastructure/receptions.controller';
import { ArrivalSyncController } from './dms/vehicles/arrival-sync.controller';
import { DmsVehicleArrivalEntity } from './arrivals/infrastructure/dms-vehicle-arrival.entity';
import { TypeOrmArrivalRepository } from './arrivals/infrastructure/typeorm-arrival.repository';
import { TypeOrmReceptionBatchRepository } from './arrivals/infrastructure/typeorm-reception-batch.repository';
import { TypeOrmReceptionRepository } from './arrivals/infrastructure/typeorm-reception.repository';
import { VehicleReceptionEntity } from './arrivals/infrastructure/vehicle-reception.entity';
import { ListTransfersUseCase } from './transfers/application/list-transfers.use-case';
import { ReceiveTransferUseCase } from './transfers/application/receive-transfer.use-case';
import { SendTransferUseCase } from './transfers/application/send-transfer.use-case';
import { TransferRepository } from './transfers/application/transfer.repository';
import { TransfersController } from './transfers/infrastructure/transfers.controller';
import { TypeOrmTransferRepository } from './transfers/infrastructure/typeorm-transfer.repository';
import { VehicleTransferEntity } from './transfers/infrastructure/vehicle-transfer.entity';
import { RequestTypeEntity } from './request-types/request-type.entity';
import { RequestTypesController } from './request-types/request-types.controller';
import { RequestTypesService } from './request-types/request-types.service';
import { VehicleRequestEventEntity } from './vehicle-requests/vehicle-request-event.entity';
import { VehicleRequestItemEntity } from './vehicle-requests/vehicle-request-item.entity';
import { VehicleRequestEntity } from './vehicle-requests/vehicle-request.entity';
import { VehicleRequestsController } from './vehicle-requests/vehicle-requests.controller';
import { VehicleRequestsService } from './vehicle-requests/vehicle-requests.service';
import { VehiclesController } from './vehicles/vehicles.controller';
import { VehiclesService } from './vehicles/vehicles.service';

// DMS: de dónde vienen esos datos (SQL Server, o un falso para desarrollo) y cómo se copian.
import { BoxEntity } from './boxes/box.entity';
import { BoxesController } from './boxes/boxes.controller';
import { BoxesService } from './boxes/boxes.service';
import { FakeLocationSource } from './dms/locations/fake-location-source';
import { FakeVehicleSource } from './dms/vehicles/fake-vehicle-source';
import { FakeWarehouseSource } from './dms/warehouses/fake-warehouse-source';
import { LocationSource } from './dms/locations/location-source';
import { LocationSyncController } from './dms/locations/location-sync.controller';
import { LocationSyncService } from './dms/locations/location-sync.service';
import { SqlServerLocationSource } from './dms/locations/sql-server-location-source';
import { SqlServerVehicleSource } from './dms/vehicles/sql-server-vehicle-source';
import { SqlServerWarehouseSource } from './dms/warehouses/sql-server-warehouse-source';
import { SyncRunsController } from './dms/sync-runs.controller';
import { VehicleSource } from './arrivals/application/vehicle-source';
import { WarehouseSource } from './dms/warehouses/warehouse-source';
import { WarehouseSyncController } from './dms/warehouses/warehouse-sync.controller';
import { WarehouseSyncService } from './dms/warehouses/warehouse-sync.service';

/** `DMS_PROVIDER=sqlserver` usa el DMS real; cualquier otro valor (o ninguno) usa el adaptador falso. */
const useRealDms = (config: ConfigService) => config.get('DMS_PROVIDER') === 'sqlserver';

@Module({
	imports: [
		TypeOrmModule.forFeature([WarehouseEntity, LocationEntity, BoxEntity, VehicleEntity, VehicleEventEntity, DeliveryNoteEntity, DmsVehicleArrivalEntity, VehicleReceptionEntity, VehicleTransferEntity, RequestTypeEntity, VehicleRequestEntity, VehicleRequestItemEntity, VehicleRequestEventEntity, SyncRunEntity, ReceptionPhotoEntity]),
		ApiDmsModule,
		FilesModule,
	],
	controllers: [
		WarehousesController,
		LocationsController,
		BoxesController,
		VehiclesController,
		WarehouseSyncController,
		LocationSyncController,
		ArrivalsController,
		ArrivalReceptionController,
		ReceptionsController,
		ReceptionPhotosController,
		DeliveryNoteFilesController,
		TransfersController,
		RequestTypesController,
		VehicleRequestsController,
		ArrivalSyncController,
		SyncRunsController,
	],
	providers: [
		WarehousesService,
		ReceptionPhotosService,
		DeliveryNoteFilesService,
		LocationsService,
		BoxesService,
		VehiclesService,
		WarehouseSyncService,
		LocationSyncService,
		SyncArrivalsUseCase,
		ListArrivalsUseCase,
		RegisterVehicleReceptionUseCase,
		CompleteReceptionsUseCase,
		ListReceptionsUseCase,
		UpdateReceptionUseCase,
		RequestTypesService,
		VehicleRequestsService,
		SendTransferUseCase,
		ReceiveTransferUseCase,
		ListTransfersUseCase,
		TypeOrmTransferRepository,
		{ provide: TransferRepository, useExisting: TypeOrmTransferRepository },
		TypeOrmReceptionBatchRepository,
		{ provide: ReceptionBatchRepository, useExisting: TypeOrmReceptionBatchRepository },
		TypeOrmReceptionRepository,
		{ provide: ReceptionRepository, useExisting: TypeOrmReceptionRepository },
		TypeOrmArrivalRepository,
		{ provide: ArrivalRepository, useExisting: TypeOrmArrivalRepository },
		FakeWarehouseSource,
		SqlServerWarehouseSource,
		FakeLocationSource,
		SqlServerLocationSource,
		FakeVehicleSource,
		SqlServerVehicleSource,
		{
			provide: WarehouseSource,
			inject: [ConfigService, FakeWarehouseSource, SqlServerWarehouseSource],
			useFactory: (config: ConfigService, fake: FakeWarehouseSource, real: SqlServerWarehouseSource) =>
				useRealDms(config) ? real : fake,
		},
		{
			provide: LocationSource,
			inject: [ConfigService, FakeLocationSource, SqlServerLocationSource],
			useFactory: (config: ConfigService, fake: FakeLocationSource, real: SqlServerLocationSource) =>
				useRealDms(config) ? real : fake,
		},
		{
			provide: VehicleSource,
			inject: [ConfigService, FakeVehicleSource, SqlServerVehicleSource],
			useFactory: (config: ConfigService, fake: FakeVehicleSource, real: SqlServerVehicleSource) =>
				useRealDms(config) ? real : fake,
		},
	],
	exports: [],
})
export class ApiInventoryModule {}
