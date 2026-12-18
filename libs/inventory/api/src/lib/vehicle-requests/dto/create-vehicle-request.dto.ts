import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsEmail, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';

export const MAX_REQUEST_VEHICLES = 50;

export class CreateVehicleRequestDto {
    @ApiProperty({ format: 'uuid', description: 'Tipo de solicitud (debe estar activo)' })
    @IsUUID()
    requestTypeId!: string;

    @ApiProperty({ format: 'uuid', description: 'Ubicación a la que se piden los vehículos (activa)' })
    @IsUUID()
    destinationLocationId!: string;

    @ApiProperty({ example: '2026-12-20', description: 'Fecha en que se necesitan (AAAA-MM-DD); no puede ser anterior a hoy' })
    @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'requiredDate debe tener el formato AAAA-MM-DD' })
    requiredDate!: string;

    @ApiProperty({ type: [String], description: `Vehículos pedidos (1 a ${MAX_REQUEST_VEHICLES}), sin repetir` })
    @IsArray()
    @ArrayMinSize(1)
    @ArrayMaxSize(MAX_REQUEST_VEHICLES)
    @ArrayUnique()
    @IsUUID('all', { each: true })
    vehicleIds!: string[];

    @ApiPropertyOptional({ nullable: true, maxLength: 1000 })
    @IsOptional()
    @IsString()
    @MaxLength(1000)
    comment?: string | null;

    @ApiPropertyOptional({ nullable: true, description: 'Quién la pide (correo). Opcional mientras no exista el login' })
    @IsOptional()
    @IsEmail()
    requestedByEmail?: string | null;
}
