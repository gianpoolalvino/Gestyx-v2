import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FilesService } from '@gestyx/api-files';
import { MAX_RECEPTION_PHOTOS, type ReceptionPhoto, type VehiclePhotoKey } from '@gestyx/contracts-inventory';
import { VehicleReceptionEntity } from '../arrivals/infrastructure/vehicle-reception.entity';
import { ReceptionPhotoEntity } from './reception-photo.entity';

@Injectable()
export class ReceptionPhotosService {
    constructor(
        @InjectRepository(ReceptionPhotoEntity) private readonly photos: Repository<ReceptionPhotoEntity>,
        @InjectRepository(VehicleReceptionEntity) private readonly receptions: Repository<VehicleReceptionEntity>,
        private readonly files: FilesService,
    ) {}

    async add(receptionId: string, data: Buffer, slot: VehiclePhotoKey | null): Promise<ReceptionPhoto> {
        const reception = await this.receptions.findOne({ where: { id: receptionId }, relations: { vehicle: true } });
        if (!reception?.vehicle) {
            throw new NotFoundException('No existe esa recepción');
        }
        const existing = await this.photos.find({ where: { receptionId } });
        if (existing.length >= MAX_RECEPTION_PHOTOS) {
            throw new ConflictException(`Un ingreso admite hasta ${MAX_RECEPTION_PHOTOS} fotos`);
        }
        if (slot && existing.some((photo) => photo.slot === slot)) {
            throw new ConflictException('Esa vista ya tiene foto');
        }
        const position = Math.max(0, ...existing.map((photo) => photo.position)) + 1;
        const file = await this.files.saveImage(data, { folder: ['ingresosvin', reception.vehicle.vin.toUpperCase().replace(/[^A-Z0-9]/g, '')], suffix: position });
        try {
            const saved = await this.photos.save(this.photos.create({ receptionId, slot, position, fileKey: file.key, fileMime: file.mime, sizeBytes: file.size }));
            return toReceptionPhoto(saved);
        } catch (error) {
            // Sin fila nadie podría encontrar el archivo: se borra para no dejarlo huérfano.
            await this.files.discard(file.key);
            throw error;
        }
    }

    /** El archivo se busca por los ids de la base: el cliente nunca indica una ruta del almacenamiento. */
    async content(receptionId: string, photoId: string): Promise<{ data: Uint8Array; mime: string }> {
        const photo = await this.photos.findOne({ where: { id: photoId, receptionId } });
        if (!photo) {
            throw new NotFoundException('No existe esa foto');
        }
        return { data: await this.files.read(photo.fileKey), mime: photo.fileMime };
    }
}

export function toReceptionPhoto(photo: ReceptionPhotoEntity): ReceptionPhoto {
    return { id: photo.id, slot: photo.slot, position: photo.position, createdAt: photo.createdAt.toISOString() };
}
