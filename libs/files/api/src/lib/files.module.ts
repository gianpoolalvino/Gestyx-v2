import { Module } from '@nestjs/common';
import { FilesService } from './files.service';
import { ObjectStorage } from './storage/object-storage';
import { S3ObjectStorage } from './storage/s3-object-storage';

@Module({
    providers: [{ provide: ObjectStorage, useClass: S3ObjectStorage }, FilesService],
    exports: [FilesService],
})
export class FilesModule {}
