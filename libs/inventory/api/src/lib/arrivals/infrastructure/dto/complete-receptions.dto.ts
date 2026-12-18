import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayNotEmpty, ArrayUnique, IsArray, IsEmail, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CompleteReceptionsDto {
    @ApiProperty({ type: [String], format: 'uuid', description: 'Ids de las recepciones de la tanda que se cierra' })
    @IsArray()
    @ArrayNotEmpty()
    @ArrayMaxSize(200)
    @ArrayUnique()
    @IsUUID(undefined, { each: true })
    receptionIds!: string[];

    @ApiPropertyOptional({ nullable: true, maxLength: 60, description: 'Número de la guía. Opcional: sin número se cierra sin guía. Se normaliza (sin espacios, mayúsculas) y, si ya existe, se reutiliza' })
    @IsOptional()
    @IsString()
    @MaxLength(60)
    deliveryNoteNumber?: string | null;

    @ApiPropertyOptional({ type: [String], nullable: true, description: 'VIN que trae la guía adjunta. Si se envía, deben ser exactamente los VIN de las recepciones (ni uno más ni uno menos); si no, 422. Sin guía, no se envía' })
    @IsOptional()
    @IsArray()
    @ArrayMaxSize(200)
    @IsString({ each: true })
    @MaxLength(30, { each: true })
    guideVins?: string[] | null;

    @ApiPropertyOptional({ nullable: true, description: 'Quién cierra (correo). Opcional mientras no exista el login' })
    @IsOptional()
    @IsEmail()
    actorEmail?: string | null;
}
