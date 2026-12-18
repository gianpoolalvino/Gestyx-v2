import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';

export class ReceiveTransferDto {
    @ApiPropertyOptional({ nullable: true, maxLength: 1000, description: 'Observaciones al recibir' })
    @IsOptional()
    @IsString()
    @MaxLength(1000)
    notes?: string | null;

    @ApiPropertyOptional({ nullable: true, description: 'Quién confirma (correo). Opcional mientras no exista el login' })
    @IsOptional()
    @IsEmail()
    receivedByEmail?: string | null;
}
