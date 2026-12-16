import { Inject } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Err, Ok, Result } from 'oxide.ts';
import { MONTHLY_BUDGET_REPOSITORY } from '../../monthly-budget.di-tokens';
import { MonthlyBudgetRepositoryPort } from '../../database/monthly-budget.repository.port';
import {
  MonthlyBudgetAccessDeniedError,
  MonthlyBudgetNotFoundError,
  SavingsWithdrawalNotFoundError,
} from '../../domain/monthly-budget.errors';

export class DepositSavingsWithdrawalCommand {
  readonly budgetId: string;
  readonly withdrawalId: string;
  readonly requesterId: string;
  constructor(props: DepositSavingsWithdrawalCommand) {
    Object.assign(this, props);
  }
}

@CommandHandler(DepositSavingsWithdrawalCommand)
export class DepositSavingsWithdrawalService implements ICommandHandler {
  constructor(
    @Inject(MONTHLY_BUDGET_REPOSITORY)
    private readonly repo: MonthlyBudgetRepositoryPort,
  ) {}

  async execute(
    command: DepositSavingsWithdrawalCommand,
  ): Promise<
    Result<
      void,
      | MonthlyBudgetNotFoundError
      | MonthlyBudgetAccessDeniedError
      | SavingsWithdrawalNotFoundError
    >
  > {
    const found = await this.repo.findOneById(command.budgetId);
    if (found.isNone()) return Err(new MonthlyBudgetNotFoundError());

    const budget = found.unwrap();
    if (!budget.isOwnedBy(command.requesterId))
      return Err(new MonthlyBudgetAccessDeniedError());

    const marked = await this.repo.transaction(() =>
      this.repo.markSavingsWithdrawalDeposited(
        command.budgetId,
        command.withdrawalId,
      ),
    );
    if (!marked) return Err(new SavingsWithdrawalNotFoundError());

    return Ok(undefined);
  }
}
