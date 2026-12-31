import { Inject } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Err, Ok, Result } from 'oxide.ts';
import { INCOME_SOURCE_REPOSITORY } from '../../income-source.di-tokens';
import { IncomeSourceRepositoryPort } from '../../database/income-source.repository.port';
import {
  IncomeSourceAccessDeniedError,
  IncomeSourceNotFoundError,
} from '../../domain/income-source.errors';
import { UpdateIncomeSourceCommand } from './update-income-source.command';

@CommandHandler(UpdateIncomeSourceCommand)
export class UpdateIncomeSourceService implements ICommandHandler {
  constructor(
    @Inject(INCOME_SOURCE_REPOSITORY)
    private readonly repo: IncomeSourceRepositoryPort,
  ) {}

  async execute(
    command: UpdateIncomeSourceCommand,
  ): Promise<
    Result<boolean, IncomeSourceNotFoundError | IncomeSourceAccessDeniedError>
  > {
    const found = await this.repo.findOneById(command.incomeSourceId);
    if (found.isNone()) return Err(new IncomeSourceNotFoundError());

    const source = found.unwrap();
    if (!source.isOwnedBy(command.requesterId))
      return Err(new IncomeSourceAccessDeniedError());

    source.update({
      name: command.name,
      amount: command.amount,
      expectedDay: command.expectedDay,
    });
    await this.repo.transaction(() => this.repo.createNewVersion(source));

    return Ok(true);
  }
}
