import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsEmail, IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export const TARGET_STATUSES = ['received', 'processing', 'dispatched', 'delivered', 'rejected'] as const;

export class ChangeRequestStatusDto {
    @ApiProperty({ enum: TARGET_STATUSES, description: 'Estado al que pasan los vehículos. Solo al paso siguiente, o a rejected antes de despachar' })
    @IsIn(TARGET_STATUSES)
    to!: (typeof TARGET_STATUSES)[number];

    @ApiPropertyOptional({ type: [String], description: 'Cuáles vehículos (ids de los renglones de la solicitud). Si se omite, todos los que puedan pasar a ese estado' })
    @IsOptional()
    @IsArray()
    @IsUUID('all', { each: true })
    itemIds?: string[];

    @ApiPropertyOptional({ nullable: true, maxLength: 1000, description: 'Observaciones; obligatorias al rechazar (es el motivo)' })
    @IsOptional()
    @IsString()
    @MaxLength(1000)
    notes?: string | null;

    @ApiPropertyOptional({ nullable: true, description: 'Quién lo hace (correo). Opcional mientras no exista el login' })
    @IsOptional()
    @IsEmail()
    actorEmail?: string | null;
}
