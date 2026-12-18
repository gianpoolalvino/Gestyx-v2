import type { RequestType } from '@gestyx/contracts-inventory';
import { RequestTypeEntity } from './request-type.entity';

export function toRequestType(entity: RequestTypeEntity): RequestType {
    return {
        id: entity.id,
        code: entity.code,
        name: entity.name,
        dueDays: entity.dueDays,
        firstAlertDays: entity.firstAlertDays,
        finalAlertDays: entity.finalAlertDays,
        isActive: entity.isActive,
    };
}
