import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

/** La ubicación de un box no se cambia: si hace falta otra, se crea un box nuevo. */
export class UpdateBoxDto {
    @ApiPropertyOptional({ example: 'Recepción motos' })
    @IsOptional()
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    name?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsBoolean()
    isActive?: boolean;
}
