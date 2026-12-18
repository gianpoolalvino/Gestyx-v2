import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Max, Min } from 'class-validator';

/** El `code` no se cambia: es la clave estable que usa el código. Lo que no se manda no se toca. */
export class UpdateRequestTypeDto {
    @ApiPropertyOptional({ example: 'Entrega' })
    @IsOptional()
    @IsString()
    @IsNotEmpty()
    @MaxLength(60)
    name?: string;

    @ApiPropertyOptional({ example: 5 })
    @IsOptional()
    @IsInt()
    @Min(1)
    @Max(365)
    dueDays?: number;

    @ApiPropertyOptional({ example: 3 })
    @IsOptional()
    @IsInt()
    @Min(0)
    @Max(365)
    firstAlertDays?: number;

    @ApiPropertyOptional({ example: 4 })
    @IsOptional()
    @IsInt()
    @Min(0)
    @Max(365)
    finalAlertDays?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsBoolean()
    isActive?: boolean;
}
