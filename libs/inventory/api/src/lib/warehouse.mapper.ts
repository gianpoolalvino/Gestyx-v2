import type { Warehouse } from '@gestyx/contracts-inventory';
import { WarehouseEntity } from './warehouse.entity';

export function toWarehouse(entity: WarehouseEntity): Warehouse {
    return {
        id: entity.id,
        dmsId: entity.dmsId,
        name: entity.name,
        isActive: entity.isActive,
        syncedAt: entity.syncedAt ? entity.syncedAt.toISOString() : null,
    };
}