import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Ok, Result } from 'oxide.ts';
import { PrismaService } from '@libs/db/prisma.service';
import { OrderBy, Paginated } from '@libs/ddd';
import { PaginatedParams, PaginatedQueryBase } from '@libs/ddd/query.base';
import { monthsBetween } from '@libs/versioning/version-for-month';
import { SavingsEngine } from '@modules/savings/savings-engine.service';
import { budgetMonths } from '../../domain/budget-months';
import { MonthlyBudget, monthlyBudgetFor } from '../../domain/monthly-budget';

export class FindMonthlyBudgetsQuery extends PaginatedQueryBase {
  readonly userId: string;

  constructor(props: PaginatedParams<FindMonthlyBudgetsQuery>) {
    super(props);
    this.userId = props.userId;
  }
}

function sortBudgets(
  budgets: readonly MonthlyBudget[],
  orderBy: OrderBy,
): MonthlyBudget[] {
  const dir = orderBy.param === 'asc' ? 1 : -1;
  if (orderBy.field === 'receivedAmount') {
    return [...budgets].sort(
      (a, b) =>
        dir * (a.receivedAmount - b.receivedAmount) || monthsBetween(a, b),
    );
  }
  return [...budgets].sort((a, b) => dir * monthsBetween(b, a));
}

// Months are computed, so there is no table to sort or paginate: both happen
// in memory, like the savings history.
@QueryHandler(FindMonthlyBudgetsQuery)
export class FindMonthlyBudgetsQueryHandler implements IQueryHandler {
  constructor(
    private readonly prisma: PrismaService,
    private readonly savingsEngine: SavingsEngine,
  ) {}

  async execute(
    query: FindMonthlyBudgetsQuery,
  ): Promise<Result<Paginated<MonthlyBudget>, never>> {
    const now = new Date();
    const [charges, incomeSources, savingsHistory] = await Promise.all([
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
      this.savingsEngine.getHistory(query.userId),
    ]);

    const budgets = budgetMonths(charges, incomeSources, now).map(
      (budgetMonth) =>
        monthlyBudgetFor(
          charges,
          incomeSources,
          savingsHistory,
          budgetMonth,
          now,
        ),
    );
    const sorted = sortBudgets(budgets, query.orderBy);

    return Ok(
      new Paginated({
        data: sorted.slice(query.offset, query.offset + query.limit),
        count: budgets.length,
        limit: query.limit,
        page: query.page,
      }),
    );
  }
}
