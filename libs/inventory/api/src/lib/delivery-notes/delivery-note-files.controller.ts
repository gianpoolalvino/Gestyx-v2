import { BadRequestException, Controller, Get, Header, HttpCode, Param, ParseUUIDPipe, Post, StreamableFile, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { MAX_PDF_BYTES } from '@gestyx/contracts-files';
import { DeliveryNoteFilesService } from './delivery-note-files.service';

@ApiTags('delivery-notes')
@Controller('delivery-notes/:id/file')
export class DeliveryNoteFilesController {
    constructor(private readonly files: DeliveryNoteFilesService) {}

    @Post()
    @HttpCode(204)
    @ApiConsumes('multipart/form-data')
    @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } }, required: ['file'] } })
    @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_PDF_BYTES, files: 1, fields: 0 } }))
    attach(@Param('id', new ParseUUIDPipe()) id: string, @UploadedFile() file: { buffer: Buffer; originalname: string } | undefined): Promise<void> {
        if (!file) {
            throw new BadRequestException('Falta el archivo');
        }
        return this.files.attach(id, file.buffer, file.originalname);
    }

    @Get()
    @Header('X-Content-Type-Options', 'nosniff')
    @Header('Cache-Control', 'private, max-age=3600')
    async content(@Param('id', new ParseUUIDPipe()) id: string): Promise<StreamableFile> {
        const { data, mime } = await this.files.content(id);
        return new StreamableFile(data, { type: mime, disposition: 'inline' });
    }
}
