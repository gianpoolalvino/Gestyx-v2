import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WarehouseEntity } from './warehouse.entity';
import { WarehousesService } from './warehouses.service';
import { WarehousesController } from './warehouses.controller';

@Module({
	imports: [
		TypeOrmModule.forFeature([WarehouseEntity]),
	],
	controllers: [WarehousesController],
	providers: [WarehousesService],
	exports: [],
})
export class ApiInventoryModule {}
