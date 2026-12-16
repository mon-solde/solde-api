import { Inject } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Err, Ok, Result } from 'oxide.ts';
import { DEBT_REPOSITORY } from '../../debt.di-tokens';
import { DebtRepositoryPort } from '../../database/debt.repository.port';
import {
  DebtAccessDeniedError,
  DebtNotFoundError,
  RepaymentNotFoundError,
} from '../../domain/debt.errors';
import { DepositRepaymentCommand } from './deposit-repayment.command';

@CommandHandler(DepositRepaymentCommand)
export class DepositRepaymentService implements ICommandHandler {
  constructor(
    @Inject(DEBT_REPOSITORY)
    private readonly debtRepo: DebtRepositoryPort,
  ) {}

  async execute(
    command: DepositRepaymentCommand,
  ): Promise<
    Result<
      void,
      DebtNotFoundError | DebtAccessDeniedError | RepaymentNotFoundError
    >
  > {
    const found = await this.debtRepo.findOneById(command.debtId);
    if (found.isNone()) return Err(new DebtNotFoundError());

    const debt = found.unwrap();
    if (!debt.isOwnedBy(command.requesterId))
      return Err(new DebtAccessDeniedError());

    const repayment = await this.debtRepo.findRepayment(
      command.debtId,
      command.repaymentId,
    );
    if (!repayment) return Err(new RepaymentNotFoundError());

    await this.debtRepo.transaction(() =>
      this.debtRepo.markRepaymentDeposited(command.repaymentId),
    );
    return Ok(undefined);
  }
}
