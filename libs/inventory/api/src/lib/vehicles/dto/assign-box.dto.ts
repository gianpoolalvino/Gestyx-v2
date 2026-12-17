import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, ValidateIf } from 'class-validator';

export class AssignBoxDto {
    @ApiProperty({
        nullable: true,
        format: 'uuid',
        description: 'Id del box en Gestyx, o null para quitar el box del vehículo',
    })
    @ValidateIf((_, value) => value !== null)
    @IsUUID()
    boxId!: string | null;
}
