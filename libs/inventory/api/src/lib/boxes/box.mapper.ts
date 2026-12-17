import type { Box } from '@gestyx/contracts-inventory';
import { BoxEntity } from './box.entity';

export function toBox(entity: BoxEntity): Box {
    return {
        id: entity.id,
        locationId: entity.locationId,
        name: entity.name,
        isActive: entity.isActive,
    };
}
