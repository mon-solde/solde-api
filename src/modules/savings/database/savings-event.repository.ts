import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '@libs/db/prisma.service';
import { PrismaRepositoryBase } from '@libs/db/prisma-repository.base';
import { Some, None, Option } from 'oxide.ts';
import { ManualSavingsEventEntity } from '../domain/savings-event.entity';
import { ManualSavingsEventMapper } from '../savings-event.mapper';
import { ManualSavingsEventRepositoryPort } from './savings-event.repository.port';

type MovementRecord = {
  id: string;
  amount: number;
  date: Date;
  isSettled: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type ManualEventRecord = MovementRecord & {
  userId: string;
  kind: string;
  source: string;
  label: string;
};

export type ChargeWithdrawalRecord = MovementRecord & {
  recurringChargeId: string;
  source: string;
  note: string | null;
  recurringCharge?: { userId: string };
};

export type SavingsTransferRecord = MovementRecord & {
  userId: string;
  from: string;
  note: string | null;
};

export type ManualSavingsEventModel =
  | ManualEventRecord
  | ChargeWithdrawalRecord
  | SavingsTransferRecord;

@Injectable()
export class ManualSavingsEventRepository
  extends PrismaRepositoryBase<
    ManualSavingsEventEntity,
    ManualSavingsEventModel
  >
  implements ManualSavingsEventRepositoryPort
{
  protected modelName = 'manualSavingsEvent';

  constructor(
    prisma: PrismaService,
    mapper: ManualSavingsEventMapper,
    eventEmitter: EventEmitter2,
  ) {
    super(
      prisma,
      mapper,
      eventEmitter,
      new Logger(ManualSavingsEventRepository.name),
    );
  }

  // A movement lives in the table of its reason, see schema.prisma.
  private tableOf(entity: ManualSavingsEventEntity) {
    switch (entity.getProps().reason?.type) {
      case 'CHARGE':
        return this.client.chargeWithdrawal;
      case 'TRANSFER':
        return this.client.savingsTransfer;
      default:
        return this.client.manualSavingsEvent;
    }
  }

  override async findOneById(
    id: string,
  ): Promise<Option<ManualSavingsEventEntity>> {
    const where = { id };
    const [event, withdrawal, transfer] = await Promise.all([
      this.client.manualSavingsEvent.findUnique({ where }),
      this.client.chargeWithdrawal.findUnique({
        where,
        include: { recurringCharge: { select: { userId: true } } },
      }),
      this.client.savingsTransfer.findUnique({ where }),
    ]);
    const result = event ?? withdrawal ?? transfer;
    return result ? Some(this.mapper.toDomain(result)) : None;
  }

  override async insert(entity: ManualSavingsEventEntity): Promise<void> {
    entity.validate();
    await this.tableOf(entity).create({
      data: this.mapper.toPersistence(entity),
    });
  }

  override async delete(entity: ManualSavingsEventEntity): Promise<boolean> {
    entity.validate();
    await this.tableOf(entity).delete({ where: { id: entity.id } });
    return true;
  }

  async save(entity: ManualSavingsEventEntity): Promise<void> {
    await this.tableOf(entity).update({
      where: { id: entity.id },
      data: { isSettled: entity.getProps().isSettled },
    });
  }
}
