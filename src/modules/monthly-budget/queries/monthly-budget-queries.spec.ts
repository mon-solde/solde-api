import { RequestContextService } from '@libs/application/context/AppRequestContext';
import { PrismaService } from '@libs/db/prisma.service';
import { MonthlyBudgetNotFoundError } from '../domain/monthly-budget.errors';
import {
  FindMonthlyBudgetQuery,
  FindMonthlyBudgetQueryHandler,
} from './find-monthly-budget/find-monthly-budget.query-handler';
import {
  FindMonthlyBudgetsQuery,
  FindMonthlyBudgetsQueryHandler,
} from './find-monthly-budgets/find-monthly-budgets.query-handler';

const createdAt = new Date('2026-10-01T12:00:00Z');

const salary = {
  id: 'salary',
  history: [
    {
      name: 'Salary',
      amount: 150000,
      expectedDay: null,
      isActive: true,
      appliesToCreationMonth: true,
      createdAt,
    },
  ],
  received: [
    { year: 2026, month: 10, amount: 150000, receivedAt: createdAt },
    { year: 2026, month: 11, amount: 170000, receivedAt: createdAt },
    { year: 2026, month: 12, amount: 150000, receivedAt: createdAt },
  ],
};

const prisma = {
  recurringCharge: { findMany: jest.fn().mockResolvedValue([]) },
  incomeSource: { findMany: jest.fn().mockResolvedValue([salary]) },
} as unknown as PrismaService;

async function list(props: {
  field?: string;
  param?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}) {
  const result = await new FindMonthlyBudgetsQueryHandler(prisma).execute(
    new FindMonthlyBudgetsQuery({
      userId: 'user',
      page: props.page,
      limit: props.limit,
      orderBy: { field: props.field ?? 'month', param: props.param ?? 'desc' },
    }),
  );
  const page = result.unwrap();
  return {
    months: page.data.map((b) => `${b.year}-${b.month}`),
    count: page.count,
  };
}

function find(year: number, month: number) {
  return new FindMonthlyBudgetQueryHandler(prisma).execute(
    new FindMonthlyBudgetQuery({ userId: 'user', year, month }),
  );
}

describe('monthly budget queries', () => {
  beforeAll(() => {
    jest
      .spyOn(RequestContextService, 'getContext')
      .mockReturnValue({ requestId: 'test' } as never);
    jest.useFakeTimers({
      now: new Date('2026-12-30T12:00:00Z'),
      // Read-only on recent Node versions, Jest 28 can't replace it.
      doNotFake: ['performance'],
    });
  });
  afterAll(() => {
    jest.useRealTimers();
  });

  it('lists every month up to the next one, latest first', async () => {
    // Act
    const page = await list({});

    // Assert
    expect(page).toEqual({
      months: ['2027-1', '2026-12', '2026-11', '2026-10'],
      count: 4,
    });
  });

  it('sorts across a change of year from the oldest', async () => {
    // Act
    const page = await list({ param: 'asc' });

    // Assert
    expect(page.months).toEqual(['2026-10', '2026-11', '2026-12', '2027-1']);
  });

  it('sorts by received amount, latest month first when equal', async () => {
    // Act
    const page = await list({ field: 'receivedAmount', param: 'desc' });

    // Assert
    expect(page.months).toEqual(['2026-11', '2026-12', '2026-10', '2027-1']);
  });

  it('cuts the list in pages but counts every month', async () => {
    // Act
    const page = await list({ page: 1, limit: 3 });

    // Assert
    expect(page).toEqual({ months: ['2026-10'], count: 4 });
  });

  it('opens the next month without anything stored', async () => {
    // Act
    const budget = (await find(2027, 1)).unwrap();

    // Assert
    expect([budget.receivedAmount, budget.incomes.length]).toEqual([0, 1]);
  });

  it.each([
    [2029, 3],
    [2027, 2],
    [2026, 9],
    [2026, 13],
    [2026, 0],
  ])('does not find %i-%i, outside of the list', async (year, month) => {
    // Act
    const result = await find(year, month);

    // Assert
    expect(result.unwrapErr()).toBeInstanceOf(MonthlyBudgetNotFoundError);
  });
});
