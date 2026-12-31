import { Injectable } from '@nestjs/common';
import { Mapper } from '@libs/ddd';
import { ManualSavingsEventEntity } from './domain/savings-event.entity';
import { ManualSavingsEventModel } from './database/savings-event.repository';
import {
  ManualSavingsEventProps,
  SavingsMovementKind,
  SavingsSource,
} from './domain/savings-event.types';

function toProps(record: ManualSavingsEventModel): ManualSavingsEventProps {
  const common = {
    amount: record.amount,
    date: new Date(record.date),
    isSettled: record.isSettled,
  };
  if ('recurringChargeId' in record) {
    if (!record.recurringCharge)
      throw new Error(
        `ChargeWithdrawal ${record.id} was read without its charge`,
      );
    return {
      ...common,
      userId: record.recurringCharge.userId,
      kind: 'WITHDRAWAL',
      source: record.source as SavingsSource,
      label: record.note ?? undefined,
      reason: { type: 'CHARGE', recurringChargeId: record.recurringChargeId },
    };
  }
  if ('from' in record) {
    return {
      ...common,
      userId: record.userId,
      kind: 'WITHDRAWAL',
      source: record.from as SavingsSource,
      label: record.note ?? undefined,
      reason: { type: 'TRANSFER' },
    };
  }
  return {
    ...common,
    userId: record.userId,
    kind: record.kind as SavingsMovementKind,
    source: record.source as SavingsSource,
    label: record.label,
  };
}

@Injectable()
export class ManualSavingsEventMapper
  implements Mapper<ManualSavingsEventEntity, ManualSavingsEventModel, never>
{
  toPersistence(entity: ManualSavingsEventEntity): ManualSavingsEventModel {
    const p = entity.getProps();
    const common = {
      id: p.id,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      amount: p.amount,
      date: p.date,
      isSettled: p.isSettled,
    };
    switch (p.reason?.type) {
      case 'CHARGE':
        return {
          ...common,
          recurringChargeId: p.reason.recurringChargeId,
          source: p.source,
          note: p.label || null,
        };
      case 'TRANSFER':
        return {
          ...common,
          userId: p.userId,
          from: p.source,
          note: p.label || null,
        };
      default:
        return {
          ...common,
          userId: p.userId,
          kind: p.kind,
          source: p.source,
          label: p.label ?? '',
        };
    }
  }

  toDomain(record: ManualSavingsEventModel): ManualSavingsEventEntity {
    return new ManualSavingsEventEntity({
      id: record.id,
      createdAt: new Date(record.createdAt),
      updatedAt: new Date(record.updatedAt),
      props: toProps(record),
    });
  }

  toResponse(): never {
    throw new Error('Use SavingsEngine for responses');
  }
}
