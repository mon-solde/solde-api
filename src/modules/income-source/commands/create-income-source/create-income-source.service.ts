import { Inject } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Ok, Result } from 'oxide.ts';
import { AggregateID } from '@libs/ddd';
import { INCOME_SOURCE_REPOSITORY } from '../../income-source.di-tokens';
import { IncomeSourceRepositoryPort } from '../../database/income-source.repository.port';
import { IncomeSourceEntity } from '../../domain/income-source.entity';
import { CreateIncomeSourceCommand } from './create-income-source.command';

@CommandHandler(CreateIncomeSourceCommand)
export class CreateIncomeSourceService implements ICommandHandler {
  constructor(
    @Inject(INCOME_SOURCE_REPOSITORY)
    private readonly repo: IncomeSourceRepositoryPort,
  ) {}

  async execute(
    command: CreateIncomeSourceCommand,
  ): Promise<Result<AggregateID, never>> {
    const entity = IncomeSourceEntity.create({
      userId: command.userId,
      name: command.name,
      amount: command.amount,
      expectedDay: command.expectedDay,
      appliesToCurrentMonth: command.appliesToCurrentMonth,
    });

    await this.repo.transaction(() => this.repo.insert(entity));
    return Ok(entity.id);
  }
}
