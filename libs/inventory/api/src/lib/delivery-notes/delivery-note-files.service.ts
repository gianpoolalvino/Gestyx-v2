import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { DOCUMENT_IMAGE, FilesService } from '@gestyx/api-files';
import { DeliveryNoteEntity } from './delivery-note.entity';

@Injectable()
export class DeliveryNoteFilesService {
    constructor(
        @InjectRepository(DeliveryNoteEntity) private readonly notes: Repository<DeliveryNoteEntity>,
        private readonly files: FilesService,
    ) {}

    /** Guarda el archivo de una guía que aún no tiene. No reemplaza: la misma guía la comparten varios ingresos. */
    async attach(id: string, data: Buffer, originalName: string): Promise<void> {
        const note = await this.notes.findOne({ where: { id } });
        if (!note) {
            throw new NotFoundException('No existe esa guía');
        }
        if (note.fileKey) {
            throw new ConflictException('Esa guía ya tiene un archivo');
        }
        // El número lo escribe una persona: solo letras, números y guiones.
        const number = note.number.toUpperCase().replace(/[^A-Z0-9-]/g, '') || 'SIN-NUMERO';
        const file = await this.files.saveDocument(data, { folder: ['guiasvin', number], profile: DOCUMENT_IMAGE });
        const result = await this.notes.update({ id, fileKey: IsNull() }, { fileKey: file.key, fileName: originalName.slice(0, 200), fileMime: file.mime });
        if (!result.affected) {
            // Otra persona subió el archivo a la vez: el nuestro sobra.
            await this.files.discard(file.key);
            throw new ConflictException('Esa guía ya tiene un archivo');
        }
    }

    async content(id: string): Promise<{ data: Uint8Array; mime: string }> {
        const note = await this.notes.findOne({ where: { id } });
        const { fileKey, fileMime } = note ?? {};
        if (!fileKey || !fileMime) {
            throw new NotFoundException('Esa guía no tiene archivo');
        }
        return { data: await this.files.read(fileKey), mime: fileMime };
    }
}
