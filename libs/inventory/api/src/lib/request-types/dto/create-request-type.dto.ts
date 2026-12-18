import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, Max, Min } from 'class-validator';

export class CreateRequestTypeDto {
    @ApiProperty({ example: 'delivery', description: 'Clave estable: minúsculas, números y guion bajo. No se puede cambiar después' })
    @IsString()
    @Matches(/^[a-z][a-z0-9_]*$/, { message: 'code debe empezar con una letra minúscula y usar solo minúsculas, números y guion bajo' })
    @MaxLength(40)
    code!: string;

    @ApiProperty({ example: 'Entrega', description: 'Nombre para mostrar; único' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(60)
    name!: string;

    @ApiProperty({ example: 5, description: 'Días para atender la solicitud (1 a 365)' })
    @IsInt()
    @Min(1)
    @Max(365)
    dueDays!: number;

    @ApiProperty({ example: 3, description: 'Día del primer aviso de atraso (0 hasta el aviso final)' })
    @IsInt()
    @Min(0)
    @Max(365)
    firstAlertDays!: number;

    @ApiProperty({ example: 4, description: 'Día del aviso final (hasta el plazo)' })
    @IsInt()
    @Min(0)
    @Max(365)
    finalAlertDays!: number;

    @ApiPropertyOptional({ default: true })
    @IsOptional()
    @IsBoolean()
    isActive?: boolean;
}
