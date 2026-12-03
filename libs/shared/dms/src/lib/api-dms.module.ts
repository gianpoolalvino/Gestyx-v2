import { Module } from '@nestjs/common';
import { DmsClient } from './dms-client';

@Module({
	controllers: [],
	providers: [DmsClient],
	exports: [DmsClient],
})
export class ApiDmsModule {}
