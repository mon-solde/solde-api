import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '@libs/db/prisma.service';
import { PrismaRepositoryBase } from '@libs/db/prisma-repository.base';
import { Some, None, Option } from 'oxide.ts';
import { IncomeSourceEntity } from '../domain/income-source.entity';
import { IncomeSourceMapper } from '../income-source.mapper';
import { ReceivedIncomeProps } from '../domain/income-source.types';
import { IncomeSourceRepositoryPort } from './income-source.repository.port';

export type IncomeSourceVersionModel = {
  id: string;
  name: string;
  amount: number;
  expectedDay: number | null;
  isActive: boolean;
  appliesToCreationMonth: boolean;
};

export type IncomeSourceModel = {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  userId: string;
  // Always exactly one row: the most recent version, per the `include`
  // below (orderBy createdAt desc, take 1) — every source has at least one
  // version by construction (insert() always creates it alongside the source).
  history: IncomeSourceVersionModel[];
};

const currentVersionInclude = {
  history: { orderBy: { createdAt: 'desc' as const }, take: 1 },
};
const notDeleted = { deletedAt: null };

function toVersionRecord(entity: IncomeSourceEntity): IncomeSourceVersionModel {
  const props = entity.getProps();
  return {
    id: props.currentVersionId,
    name: props.name,
    amount: props.amount,
    expectedDay: props.expectedDay ?? null,
    isActive: props.isActive,
    appliesToCreationMonth: props.appliesToCreationMonth,
  };
}

@Injectable()
export class IncomeSourceRepository
  extends PrismaRepositoryBase<IncomeSourceEntity, IncomeSourceModel>
  implements IncomeSourceRepositoryPort
{
  protected modelName = 'incomeSource';

  constructor(
    prisma: PrismaService,
    mapper: IncomeSourceMapper,
    eventEmitter: EventEmitter2,
  ) {
    super(
      prisma,
      mapper,
      eventEmitter,
      new Logger(IncomeSourceRepository.name),
    );
  }

  override async findOneById(id: string): Promise<Option<IncomeSourceEntity>> {
    const result = await this.client.incomeSource.findUnique({
      where: { id, ...notDeleted },
      include: currentVersionInclude,
    });
    return result ? Some(this.mapper.toDomain(result)) : None;
  }

  // Overrides the generic mapper-driven insert() — creating a source also
  // has to create its first version in the same write, which the generic
  // flat `toPersistence()` shape can't express. See IncomeSourceMapper.
  override async insert(entity: IncomeSourceEntity): Promise<void> {
    const props = entity.getProps();
    await this.client.incomeSource.create({
      data: {
        id: entity.id,
        userId: props.userId,
        history: { create: toVersionRecord(entity) },
      },
    });
  }

  async createNewVersion(entity: IncomeSourceEntity): Promise<void> {
    entity.validate();
    await this.client.incomeSourceHistory.create({
      data: { incomeSourceId: entity.id, ...toVersionRecord(entity) },
    });
  }

  // Soft delete: past months are still computed from this source's versions.
  override async delete(entity: IncomeSourceEntity): Promise<boolean> {
    entity.validate();
    await this.client.incomeSource.update({
      where: { id: entity.id },
      data: { deletedAt: new Date() },
    });
    await entity.publishEvents(this.logger, this.eventEmitter);
    return true;
  }

  async saveReceivedIncome(
    incomeSourceId: string,
    income: ReceivedIncomeProps,
  ): Promise<void> {
    const { year, month, amount, receivedAt } = income;
    await this.client.receivedIncome.upsert({
      where: {
        incomeSourceId_year_month: { incomeSourceId, year, month },
      },
      create: { incomeSourceId, year, month, amount, receivedAt },
      update: { amount, receivedAt },
    });
  }

  async deleteReceivedIncome(
    incomeSourceId: string,
    year: number,
    month: number,
  ): Promise<boolean> {
    const { count } = await this.client.receivedIncome.deleteMany({
      where: { incomeSourceId, year, month },
    });
    return count > 0;
  }
}
