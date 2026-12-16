import { Inject } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Err, Ok, Result } from 'oxide.ts';
import { MANUAL_SAVINGS_EVENT_REPOSITORY } from '../../savings.di-tokens';
import { ManualSavingsEventRepositoryPort } from '../../database/savings-event.repository.port';
import {
  ManualSavingsEventNotFoundError,
  ManualSavingsEventAccessDeniedError,
} from '../../domain/savings-event.errors';

export class SettleManualSavingsEventCommand {
  readonly eventId: string;
  readonly requesterId: string;
  constructor(props: SettleManualSavingsEventCommand) {
    Object.assign(this, props);
  }
}

@CommandHandler(SettleManualSavingsEventCommand)
export class SettleManualSavingsEventService implements ICommandHandler {
  constructor(
    @Inject(MANUAL_SAVINGS_EVENT_REPOSITORY)
    private readonly repo: ManualSavingsEventRepositoryPort,
  ) {}

  async execute(
    command: SettleManualSavingsEventCommand,
  ): Promise<
    Result<
      void,
      ManualSavingsEventNotFoundError | ManualSavingsEventAccessDeniedError
    >
  > {
    const found = await this.repo.findOneById(command.eventId);
    if (found.isNone()) return Err(new ManualSavingsEventNotFoundError());

    const event = found.unwrap();
    if (!event.isOwnedBy(command.requesterId))
      return Err(new ManualSavingsEventAccessDeniedError());

    event.settle();
    await this.repo.transaction(() => this.repo.save(event));
    return Ok(undefined);
  }
}
