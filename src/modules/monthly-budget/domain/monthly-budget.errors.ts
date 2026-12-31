import { ExceptionBase } from '@libs/exceptions';

export class MonthlyBudgetNotFoundError extends ExceptionBase {
  static readonly message = 'Monthly budget not found';
  readonly code = 'MONTHLY_BUDGET.NOT_FOUND';
  constructor(cause?: Error) {
    super(MonthlyBudgetNotFoundError.message, cause);
  }
}
