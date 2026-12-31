import { Inject } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Err, Ok, Result } from 'oxide.ts';
import { INCOME_SOURCE_REPOSITORY } from '../../income-source.di-tokens';
import { IncomeSourceRepositoryPort } from '../../database/income-source.repository.port';
import {
  IncomeSourceAccessDeniedError,
  IncomeSourceNotFoundError,
} from '../../domain/income-source.errors';
import { ReceiveIncomeCommand } from './receive-income.command';

@CommandHandler(ReceiveIncomeCommand)
export class ReceiveIncomeService implements ICommandHandler {
  constructor(
    @Inject(INCOME_SOURCE_REPOSITORY)
    private readonly repo: IncomeSourceRepositoryPort,
  ) {}

  async execute(
    command: ReceiveIncomeCommand,
  ): Promise<
    Result<boolean, IncomeSourceAccessDeniedError | IncomeSourceNotFoundError>
  > {
    const found = await this.repo.findOneById(command.incomeSourceId);
    if (found.isNone()) return Err(new IncomeSourceNotFoundError());

    const source = found.unwrap();
    if (!source.isOwnedBy(command.requesterId))
      return Err(new IncomeSourceAccessDeniedError());

    await this.repo.transaction(() =>
      this.repo.saveReceivedIncome(source.id, {
        year: command.year,
        month: command.month,
        amount: command.amount,
        receivedAt: command.receivedAt,
      }),
    );
    return Ok(true);
  }
}
