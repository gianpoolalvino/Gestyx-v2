import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApiDmsModule, SyncRunEntity } from '@gestyx/api-dms';

// Negocio: lo que Gestyx sabe de bodegas, ubicaciones y vehículos.
import { WarehouseEntity } from './warehouses/warehouse.entity';
import { WarehousesController } from './warehouses/warehouses.controller';
import { WarehousesService } from './warehouses/warehouses.service';
import { LocationEntity } from './locations/location.entity';
import { LocationsController } from './locations/locations.controller';
import { LocationsService } from './locations/locations.service';
import { VehicleEntity } from './vehicles/vehicle.entity';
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
import { VehicleSource } from './dms/vehicles/vehicle-source';
import { VehicleSyncController } from './dms/vehicles/vehicle-sync.controller';
import { VehicleSyncService } from './dms/vehicles/vehicle-sync.service';
import { WarehouseSource } from './dms/warehouses/warehouse-source';
import { WarehouseSyncController } from './dms/warehouses/warehouse-sync.controller';
import { WarehouseSyncService } from './dms/warehouses/warehouse-sync.service';

/** `DMS_PROVIDER=sqlserver` usa el DMS real; cualquier otro valor (o ninguno) usa el adaptador falso. */
const useRealDms = (config: ConfigService) => config.get('DMS_PROVIDER') === 'sqlserver';

@Module({
	imports: [
		TypeOrmModule.forFeature([WarehouseEntity, LocationEntity, BoxEntity, VehicleEntity, SyncRunEntity]),
		ApiDmsModule,
	],
	controllers: [
		WarehousesController,
		LocationsController,
		BoxesController,
		VehiclesController,
		WarehouseSyncController,
		LocationSyncController,
		VehicleSyncController,
		SyncRunsController,
	],
	providers: [
		WarehousesService,
		LocationsService,
		BoxesService,
		VehiclesService,
		WarehouseSyncService,
		LocationSyncService,
		VehicleSyncService,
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
