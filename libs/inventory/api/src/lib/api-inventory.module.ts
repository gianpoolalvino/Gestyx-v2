import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WarehouseEntity } from './warehouse.entity';
import { WarehousesService } from './warehouses.service';
import { WarehousesController } from './warehouses.controller';
import { FakeWarehouseSource } from './fake-warehouse-source';
import { WarehouseSource } from './warehouse-source';
import { WarehouseSyncService } from './warehouse-sync.service';

@Module({
	imports: [
		TypeOrmModule.forFeature([WarehouseEntity]),
	],
	controllers: [WarehousesController],
	providers: [WarehousesService,WarehouseSyncService,
		{ provide: WarehouseSource, useClass: FakeWarehouseSource },
	],
	exports: [],
})
export class ApiInventoryModule {}
