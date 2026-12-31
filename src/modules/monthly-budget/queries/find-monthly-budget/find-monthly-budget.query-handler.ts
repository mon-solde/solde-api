import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Err, Ok, Result } from 'oxide.ts';
import { PrismaService } from '@libs/db/prisma.service';
import { budgetMonths } from '../../domain/budget-months';
import { MonthlyBudget, monthlyBudgetFor } from '../../domain/monthly-budget';
import { MonthlyBudgetNotFoundError } from '../../domain/monthly-budget.errors';

export class FindMonthlyBudgetQuery {
  readonly userId: string;
  readonly year: number;
  readonly month: number;
  constructor(props: FindMonthlyBudgetQuery) {
    Object.assign(this, props);
  }
}

@QueryHandler(FindMonthlyBudgetQuery)
export class FindMonthlyBudgetQueryHandler implements IQueryHandler {
  constructor(private readonly prisma: PrismaService) {}

  async execute(
    query: FindMonthlyBudgetQuery,
  ): Promise<Result<MonthlyBudget, MonthlyBudgetNotFoundError>> {
    const [charges, incomeSources] = await Promise.all([
      // Deleted ones included: they still count in the past months.
      this.prisma.recurringCharge.findMany({
        where: { userId: query.userId },
        include: { history: true },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.incomeSource.findMany({
        where: { userId: query.userId },
        include: { history: true, received: true },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    const budgetMonth = budgetMonths(charges, incomeSources, new Date()).find(
      (m) => m.year === query.year && m.month === query.month,
    );
    if (!budgetMonth) return Err(new MonthlyBudgetNotFoundError());

    return Ok(monthlyBudgetFor(charges, incomeSources, budgetMonth));
  }
}
