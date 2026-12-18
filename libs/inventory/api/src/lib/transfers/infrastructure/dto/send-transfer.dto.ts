import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class SendTransferDto {
    @ApiProperty({ format: 'uuid', description: 'Vehículo que se traslada' })
    @IsUUID()
    vehicleId!: string;

    @ApiProperty({ format: 'uuid', description: 'Ubicación de destino. Debe ser de la bodega del vehículo y distinta de donde está' })
    @IsUUID()
    toLocationId!: string;

    @ApiPropertyOptional({ format: 'uuid', nullable: true, description: 'Box de destino (opcional; debe ser de la ubicación de destino)' })
    @IsOptional()
    @IsUUID()
    toBoxId?: string | null;

    @ApiPropertyOptional({ nullable: true, maxLength: 120, description: 'Transportista (texto libre)' })
    @IsOptional()
    @IsString()
    @MaxLength(120)
    carrier?: string | null;

    @ApiPropertyOptional({ nullable: true, maxLength: 120, description: 'Conductor (texto libre)' })
    @IsOptional()
    @IsString()
    @MaxLength(120)
    driver?: string | null;

    @ApiPropertyOptional({ nullable: true, maxLength: 20, description: 'Placa del vehículo que lo transporta' })
    @IsOptional()
    @IsString()
    @MaxLength(20)
    truckPlate?: string | null;

    @ApiPropertyOptional({ nullable: true, maxLength: 1000, description: 'Observaciones' })
    @IsOptional()
    @IsString()
    @MaxLength(1000)
    notes?: string | null;

    @ApiPropertyOptional({ nullable: true, description: 'Quién envía (correo). Opcional mientras no exista el login' })
    @IsOptional()
    @IsEmail()
    sentByEmail?: string | null;
}
