import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsInt, IsObject, IsOptional, IsString, MaxLength, Min } from 'class-validator';

/** Lo que se puede corregir de una recepción. Lo que no se manda no se toca; `null` lo borra. */
export class UpdateReceptionDto {
    @ApiPropertyOptional({ nullable: true, description: 'Kilometraje' })
    @IsOptional()
    @IsInt()
    @Min(0)
    mileage?: number | null;

    @ApiPropertyOptional({ nullable: true, maxLength: 1000, description: 'Observaciones' })
    @IsOptional()
    @IsString()
    @MaxLength(1000)
    notes?: string | null;

    @ApiPropertyOptional({ nullable: true, description: 'Checklist de ingreso completo (reemplaza al actual): { items, keyCopies, otherAccessories }. null lo borra' })
    @IsOptional()
    @IsObject()
    checklist?: { items?: unknown; keyCopies?: unknown; otherAccessories?: unknown } | null;

    @ApiPropertyOptional({ nullable: true, description: 'Quién corrige (correo). Opcional mientras no exista el login' })
    @IsOptional()
    @IsEmail()
    editedByEmail?: string | null;
}
