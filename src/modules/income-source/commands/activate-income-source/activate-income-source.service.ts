import { Inject } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Err, Ok, Result } from 'oxide.ts';
import { INCOME_SOURCE_REPOSITORY } from '../../income-source.di-tokens';
import { IncomeSourceRepositoryPort } from '../../database/income-source.repository.port';
import {
  IncomeSourceAccessDeniedError,
  IncomeSourceNotFoundError,
} from '../../domain/income-source.errors';

export class ActivateIncomeSourceCommand {
  readonly incomeSourceId: string;
  readonly requesterId: string;
  readonly appliesToCurrentMonth: boolean;

  constructor(props: ActivateIncomeSourceCommand) {
    Object.assign(this, props);
  }
}

@CommandHandler(ActivateIncomeSourceCommand)
export class ActivateIncomeSourceService implements ICommandHandler {
  constructor(
    @Inject(INCOME_SOURCE_REPOSITORY)
    private readonly repo: IncomeSourceRepositoryPort,
  ) {}

  async execute(
    command: ActivateIncomeSourceCommand,
  ): Promise<
    Result<boolean, IncomeSourceNotFoundError | IncomeSourceAccessDeniedError>
  > {
    const found = await this.repo.findOneById(command.incomeSourceId);
    if (found.isNone()) return Err(new IncomeSourceNotFoundError());

    const source = found.unwrap();
    if (!source.isOwnedBy(command.requesterId))
      return Err(new IncomeSourceAccessDeniedError());

    // Idempotent — a second click must not add a version.
    if (source.isActive) return Ok(true);

    source.activate(command.appliesToCurrentMonth);
    await this.repo.transaction(() => this.repo.createNewVersion(source));
    return Ok(true);
  }
}
