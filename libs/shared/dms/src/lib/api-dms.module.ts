import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DmsClient } from './dms-client';
import { SyncRunEntity } from './sync-run.entity';
import { SyncLockService } from './sync-lock.service';
import { SyncRunService } from './sync-run.service';

@Module({
	imports: [TypeOrmModule.forFeature([SyncRunEntity])],
	controllers: [],
	providers: [DmsClient, SyncRunService, SyncLockService],
	exports: [DmsClient, SyncRunService, SyncLockService],
})
export class ApiDmsModule {}
