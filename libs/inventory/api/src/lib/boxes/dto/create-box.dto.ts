import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateBoxDto {
    @ApiProperty({ description: 'Id de la ubicación en Gestyx (UUID)', format: 'uuid' })
    @IsUUID()
    locationId!: string;

    @ApiProperty({ example: 'Recepción motos', description: 'Nombre, único dentro de la ubicación' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    name!: string;

    @ApiPropertyOptional({ default: true })
    @IsOptional()
    @IsBoolean()
    isActive?: boolean;
}
