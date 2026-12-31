import { Inject } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Err, Ok, Result } from 'oxide.ts';
import { INCOME_SOURCE_REPOSITORY } from '../../income-source.di-tokens';
import { IncomeSourceRepositoryPort } from '../../database/income-source.repository.port';
import {
  IncomeSourceAccessDeniedError,
  IncomeSourceNotFoundError,
  ReceivedIncomeNotFoundError,
} from '../../domain/income-source.errors';
import { DeleteReceivedIncomeCommand } from './delete-received-income.command';

@CommandHandler(DeleteReceivedIncomeCommand)
export class DeleteReceivedIncomeService implements ICommandHandler {
  constructor(
    @Inject(INCOME_SOURCE_REPOSITORY)
    private readonly repo: IncomeSourceRepositoryPort,
  ) {}

  async execute(
    command: DeleteReceivedIncomeCommand,
  ): Promise<
    Result<
      boolean,
      | IncomeSourceAccessDeniedError
      | IncomeSourceNotFoundError
      | ReceivedIncomeNotFoundError
    >
  > {
    const found = await this.repo.findOneById(command.incomeSourceId);
    if (found.isNone()) return Err(new IncomeSourceNotFoundError());

    const source = found.unwrap();
    if (!source.isOwnedBy(command.requesterId))
      return Err(new IncomeSourceAccessDeniedError());

    const deleted = await this.repo.transaction(() =>
      this.repo.deleteReceivedIncome(source.id, command.year, command.month),
    );
    if (!deleted) return Err(new ReceivedIncomeNotFoundError());

    return Ok(true);
  }
}
