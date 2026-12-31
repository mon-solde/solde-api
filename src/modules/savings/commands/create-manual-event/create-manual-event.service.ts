import { Inject } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Err, Ok, Result } from 'oxide.ts';
import { AggregateID } from '@libs/ddd';
import { RECURRING_CHARGE_REPOSITORY } from '@modules/recurring-charge/recurring-charge.di-tokens';
import { RecurringChargeRepositoryPort } from '@modules/recurring-charge/database/recurring-charge.repository.port';
import { MANUAL_SAVINGS_EVENT_REPOSITORY } from '../../savings.di-tokens';
import { ManualSavingsEventRepositoryPort } from '../../database/savings-event.repository.port';
import { ManualSavingsEventEntity } from '../../domain/savings-event.entity';
import { UnusableChargeError } from '../../domain/savings-event.errors';
import {
  SavingsMovementKind,
  SavingsSource,
  WithdrawalReason,
} from '../../domain/savings-event.types';

export class CreateManualSavingsEventCommand {
  readonly userId: string;
  readonly kind: SavingsMovementKind;
  readonly source: SavingsSource;
  readonly amount: number;
  readonly label?: string;
  readonly date: Date;
  readonly isSettled: boolean;
  readonly reason?: WithdrawalReason;
  constructor(props: CreateManualSavingsEventCommand) {
    Object.assign(this, props);
  }
}

@CommandHandler(CreateManualSavingsEventCommand)
export class CreateManualSavingsEventService implements ICommandHandler {
  constructor(
    @Inject(MANUAL_SAVINGS_EVENT_REPOSITORY)
    private readonly repo: ManualSavingsEventRepositoryPort,
    @Inject(RECURRING_CHARGE_REPOSITORY)
    private readonly charges: RecurringChargeRepositoryPort,
  ) {}

  async execute(
    command: CreateManualSavingsEventCommand,
  ): Promise<Result<AggregateID, UnusableChargeError>> {
    const { userId, kind, source, amount, label, date, isSettled } = command;
    const reason = kind === 'WITHDRAWAL' ? command.reason : undefined;
    if (reason && !(await this.isUsable(reason, userId)))
      return Err(new UnusableChargeError());

    const common = { userId, source, amount, date, isSettled };
    const entity = ManualSavingsEventEntity.create(
      reason
        ? { ...common, kind: 'WITHDRAWAL', label, reason }
        : { ...common, kind, label: label ?? '' },
    );
    await this.repo.transaction(() => this.repo.insert(entity));
    return Ok(entity.id);
  }

  // Same list as the buttons shown to the user: their active manual charges.
  private async isUsable(
    reason: WithdrawalReason,
    userId: string,
  ): Promise<boolean> {
    if (reason.type === 'TRANSFER') return true;

    const found = await this.charges.findOneById(reason.recurringChargeId);
    if (found.isNone()) return false;

    const charge = found.unwrap();
    return (
      charge.isOwnedBy(userId) &&
      charge.isActive &&
      charge.getProps().type === 'MANUAL'
    );
  }
}
