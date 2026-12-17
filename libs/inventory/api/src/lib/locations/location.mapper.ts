import type { Location } from '@gestyx/contracts-inventory';
import { LocationEntity } from './location.entity';

export function toLocation(entity: LocationEntity): Location {
    return {
        id: entity.id,
        warehouseId: entity.warehouseId,
        dmsCode: entity.dmsCode,
        name: entity.name,
        isActive: entity.isActive,
        syncedAt: entity.syncedAt ? entity.syncedAt.toISOString() : null,
    };
}
