import { BadRequestException, Body, Controller, Get, Header, Param, ParseUUIDPipe, Post, StreamableFile, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { MAX_PHOTO_BYTES } from '@gestyx/contracts-files';
import { VEHICLE_PHOTO_SLOTS, type ReceptionPhoto, type VehiclePhotoKey } from '@gestyx/contracts-inventory';
import { ReceptionPhotosService } from './reception-photos.service';

const SLOTS = VEHICLE_PHOTO_SLOTS.map((slot) => slot.key);

class UploadPhotoDto {
    @IsOptional()
    @IsIn(SLOTS)
    slot?: VehiclePhotoKey;
}

@ApiTags('receptions')
@Controller('receptions/:id/photos')
export class ReceptionPhotosController {
    constructor(private readonly photos: ReceptionPhotosService) {}

    @Post()
    @ApiConsumes('multipart/form-data')
    @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' }, slot: { type: 'string', enum: SLOTS } }, required: ['file'] } })
    @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 2 } }))
    add(@Param('id', new ParseUUIDPipe()) id: string, @UploadedFile() file: { buffer: Buffer } | undefined, @Body() dto: UploadPhotoDto): Promise<ReceptionPhoto> {
        if (!file) {
            throw new BadRequestException('Falta el archivo');
        }
        return this.photos.add(id, file.buffer, dto.slot ?? null);
    }

    @Get(':photoId')
    @Header('X-Content-Type-Options', 'nosniff')
    @Header('Cache-Control', 'private, max-age=3600')
    async content(@Param('id', new ParseUUIDPipe()) id: string, @Param('photoId', new ParseUUIDPipe()) photoId: string): Promise<StreamableFile> {
        const { data, mime } = await this.photos.content(id, photoId);
        return new StreamableFile(data, { type: mime });
    }
}
