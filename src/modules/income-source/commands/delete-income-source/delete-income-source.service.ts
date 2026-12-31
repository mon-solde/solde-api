import { Inject } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Err, Ok, Result } from 'oxide.ts';
import { INCOME_SOURCE_REPOSITORY } from '../../income-source.di-tokens';
import { IncomeSourceRepositoryPort } from '../../database/income-source.repository.port';
import {
  IncomeSourceAccessDeniedError,
  IncomeSourceNotFoundError,
} from '../../domain/income-source.errors';

export class DeleteIncomeSourceCommand {
  readonly incomeSourceId: string;
  readonly requesterId: string;

  constructor(props: DeleteIncomeSourceCommand) {
    Object.assign(this, props);
  }
}

@CommandHandler(DeleteIncomeSourceCommand)
export class DeleteIncomeSourceService implements ICommandHandler {
  constructor(
    @Inject(INCOME_SOURCE_REPOSITORY)
    private readonly repo: IncomeSourceRepositoryPort,
  ) {}

  async execute(
    command: DeleteIncomeSourceCommand,
  ): Promise<
    Result<boolean, IncomeSourceNotFoundError | IncomeSourceAccessDeniedError>
  > {
    const found = await this.repo.findOneById(command.incomeSourceId);
    if (found.isNone()) return Err(new IncomeSourceNotFoundError());

    const source = found.unwrap();
    if (!source.isOwnedBy(command.requesterId))
      return Err(new IncomeSourceAccessDeniedError());

    // The month in progress still counts it, the next ones don't.
    const wasActive = source.isActive;
    if (wasActive) source.deactivate(false);
    await this.repo.transaction(async () => {
      if (wasActive) await this.repo.createNewVersion(source);
      await this.repo.delete(source);
    });
    return Ok(true);
  }
}
