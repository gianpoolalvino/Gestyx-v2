import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DmsClient } from './dms-client';
import { SyncRunEntity } from './sync-run.entity';

@Module({
	imports: [TypeOrmModule.forFeature([SyncRunEntity])],
	controllers: [],
	providers: [DmsClient],
	exports: [DmsClient],
})
export class ApiDmsModule {}
