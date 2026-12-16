import { PrismaService } from '@libs/db/prisma.service';
import {
  FindDebtsQuery,
  FindDebtsQueryHandler,
} from './find-debts.query-handler';

function debtRow(
  repayments: { amount: number; isSettled: boolean }[],
  handedOver = true,
) {
  return {
    id: 'debt',
    createdAt: new Date('2026-12-05'),
    updatedAt: new Date('2026-12-05'),
    ownerId: 'owner',
    contactId: 'camille',
    role: 'LENDER',
    amount: 47112,
    date: new Date('2026-12-05'),
    type: 'MANUAL',
    overrideStatus: null,
    repayments: repayments.map((repayment, index) => ({
      id: `repayment-${index}`,
      date: new Date('2026-12-16'),
      note: null,
      source: 'CASH',
      ...repayment,
    })),
    manualDebt: { description: null, isSettled: handedOver },
  };
}

// The handler only reads through prisma.debt: a stub is enough, no database.
async function findDebts(row: ReturnType<typeof debtRow>) {
  const prisma = {
    debt: {
      findMany: async () => [row],
      count: async () => 1,
    },
  } as unknown as PrismaService;

  const result = await new FindDebtsQueryHandler(prisma).execute(
    new FindDebtsQuery({
      userId: 'owner',
      limit: 10,
      page: 0,
      orderBy: { field: 'date', param: 'desc' },
    }),
  );
  return result.unwrap();
}

describe('FindDebtsQueryHandler', () => {
  it('keeps the full amount due while repayments are not deposited', async () => {
    const { data, totals } = await findDebts(
      debtRow([
        { amount: 2300, isSettled: false },
        { amount: 2078, isSettled: false },
      ]),
    );

    expect(data[0].remaining).toBe(47112);
    expect(data[0].totalRepaid).toBe(0);
    expect(totals.lentRemaining).toBe(47112);
    // Still listed in the history, so they can be deposited later.
    expect(data[0].repayments).toHaveLength(2);
  });

  it('subtracts a repayment as soon as it is deposited', async () => {
    const { data, totals } = await findDebts(
      debtRow([
        { amount: 2300, isSettled: true },
        { amount: 2078, isSettled: false },
      ]),
    );

    expect(data[0].remaining).toBe(44812);
    expect(totals.lentRemaining).toBe(44812);
  });

  it('does not count a loan whose money has not been handed over', async () => {
    const { totals } = await findDebts(debtRow([], false));

    expect(totals.lentRemaining).toBe(0);
    expect(totals.lentCount).toBe(0);
  });
});
