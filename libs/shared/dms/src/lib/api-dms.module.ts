import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DmsClient } from './dms-client';
import { SyncRunEntity } from './sync-run.entity';
import { SyncRunService } from './sync-run.service';

@Module({
	imports: [TypeOrmModule.forFeature([SyncRunEntity])],
	controllers: [],
	providers: [DmsClient, SyncRunService],
	exports: [DmsClient, SyncRunService],
})
export class ApiDmsModule {}
