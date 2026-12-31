import { Inject } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Err, Ok, Result } from 'oxide.ts';
import { RECURRING_CHARGE_REPOSITORY } from '../../recurring-charge.di-tokens';
import { RecurringChargeRepositoryPort } from '../../database/recurring-charge.repository.port';
import {
  RecurringChargeAccessDeniedError,
  RecurringChargeNotFoundError,
} from '../../domain/recurring-charge.errors';

export class DeactivateRecurringChargeCommand {
  readonly chargeId: string;
  readonly requesterId: string;
  readonly appliesToCurrentMonth: boolean;

  constructor(props: DeactivateRecurringChargeCommand) {
    Object.assign(this, props);
  }
}

@CommandHandler(DeactivateRecurringChargeCommand)
export class DeactivateRecurringChargeService implements ICommandHandler {
  constructor(
    @Inject(RECURRING_CHARGE_REPOSITORY)
    private readonly repo: RecurringChargeRepositoryPort,
  ) {}

  async execute(
    command: DeactivateRecurringChargeCommand,
  ): Promise<
    Result<
      boolean,
      RecurringChargeNotFoundError | RecurringChargeAccessDeniedError
    >
  > {
    const found = await this.repo.findOneById(command.chargeId);
    if (found.isNone()) return Err(new RecurringChargeNotFoundError());

    const charge = found.unwrap();
    if (!charge.isOwnedBy(command.requesterId))
      return Err(new RecurringChargeAccessDeniedError());

    // Idempotent — a second click must not add a version.
    if (!charge.isActive) return Ok(true);

    charge.deactivate(command.appliesToCurrentMonth);
    await this.repo.transaction(() => this.repo.createNewVersion(charge));
    return Ok(true);
  }
}
