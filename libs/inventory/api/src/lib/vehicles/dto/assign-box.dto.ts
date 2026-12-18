import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsUUID, ValidateIf } from 'class-validator';

export class AssignBoxDto {
    @ApiProperty({
        nullable: true,
        format: 'uuid',
        description: 'Id del box en Gestyx, o null para quitar el box del vehículo',
    })
    @ValidateIf((_, value) => value !== null)
    @IsUUID()
    boxId!: string | null;

    @ApiPropertyOptional({ nullable: true, description: 'Quién lo hace (correo), para el diario. Opcional mientras no exista el login' })
    @IsOptional()
    @IsEmail()
    actorEmail?: string | null;
}
