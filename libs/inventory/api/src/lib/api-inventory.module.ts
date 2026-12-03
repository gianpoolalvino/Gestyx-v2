import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApiDmsModule } from '@gestyx/api-dms';
import { WarehouseEntity } from './warehouse.entity';
import { WarehousesService } from './warehouses.service';
import { WarehousesController } from './warehouses.controller';
import { FakeWarehouseSource } from './fake-warehouse-source';
import { SqlServerWarehouseSource } from './sql-server-warehouse-source';
import { WarehouseSource } from './warehouse-source';
import { WarehouseSyncService } from './warehouse-sync.service';

@Module({
	imports: [
		TypeOrmModule.forFeature([WarehouseEntity]),
		ApiDmsModule,
	],
	controllers: [WarehousesController],
	providers: [
		WarehousesService,
		WarehouseSyncService,
		FakeWarehouseSource,
		SqlServerWarehouseSource,
		{
			provide: WarehouseSource,
			inject: [ConfigService, FakeWarehouseSource, SqlServerWarehouseSource],
			useFactory: (
				config: ConfigService,
				fake: FakeWarehouseSource,
				real: SqlServerWarehouseSource,
			) => (config.get('DMS_PROVIDER') === 'sqlserver' ? real : fake),
		},
	],
	exports: [],
})
export class ApiInventoryModule {}