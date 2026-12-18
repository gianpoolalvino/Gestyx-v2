import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsInt, IsObject, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';

export class ReceiveArrivalDto {
    @ApiProperty({ format: 'uuid', description: 'Ubicación donde se deja el vehículo. Debe ser de la bodega del vehículo' })
    @IsUUID()
    locationId!: string;

    @ApiPropertyOptional({ format: 'uuid', nullable: true, description: 'Box de esa ubicación (opcional)' })
    @IsOptional()
    @IsUUID()
    boxId?: string | null;

    @ApiPropertyOptional({ nullable: true, description: 'Kilometraje al recibirlo. Si falta, se queda el que dijo el DMS' })
    @IsOptional()
    @IsInt()
    @Min(0)
    mileage?: number | null;

    @ApiPropertyOptional({ nullable: true, maxLength: 1000, description: 'Observaciones' })
    @IsOptional()
    @IsString()
    @MaxLength(1000)
    notes?: string | null;

    @ApiPropertyOptional({ nullable: true, description: 'Checklist de ingreso: { items: { jack: true, … }, keyCopies, otherAccessories }. Las claves válidas están en CHECKLIST_ITEM_KEYS' })
    @IsOptional()
    @IsObject()
    checklist?: { items?: unknown; keyCopies?: unknown; otherAccessories?: unknown } | null;

    @ApiPropertyOptional({ nullable: true, maxLength: 60, description: 'Número de la guía con la que llegó. Opcional. Se normaliza (sin espacios, mayúsculas) y, si ya existe, se reutiliza' })
    @IsOptional()
    @IsString()
    @MaxLength(60)
    deliveryNoteNumber?: string | null;

    @ApiPropertyOptional({ nullable: true, description: 'Quién recibe (correo). Opcional mientras no exista el login' })
    @IsOptional()
    @IsEmail()
    receivedByEmail?: string | null;
}
