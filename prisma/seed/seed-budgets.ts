import type { PrismaClient } from '../../src/generated/prisma/client';
import type { ApiClient } from './api-client';
import { createRng, randomAmount, toCents, yesterday } from './utils';

const MONTHS_OF_HISTORY = 15;

type ChargeBody = {
  name: string;
  // In euros.
  amount: number;
  type: 'AUTOMATIC' | 'MANUAL';
  dueDay?: number;
};

type IncomeBody = {
  name: string;
  // In euros.
  amount: number;
  expectedDay?: number;
};

const toBody = (c: ChargeBody) => ({ ...c, amount: toCents(c.amount) });

// Months are computed from the versions of the charges and incomes, and the
// API always dates a version today. So the seed replays history oldest →
// newest through the API, exactly as a user would have over time, and moves
// each new version back to the month it belongs to (the only Prisma write).
export async function seedRecurringChargesAndIncomes(
  api: ApiClient,
  prisma: PrismaClient,
): Promise<void> {
  const seedStart = new Date();
  const rng = createRng(7);
  const ids: Record<string, string> = {};

  const createCharge = async (key: string, charge: ChargeBody) => {
    ids[key] = await api.create('/v1/recurring-charges', toBody(charge));
  };

  const loyer: ChargeBody = {
    name: 'Rent',
    amount: 650,
    type: 'AUTOMATIC',
    dueDay: 3,
  };
  const internet: ChargeBody = {
    name: 'Internet',
    amount: 35,
    type: 'AUTOMATIC',
    dueDay: 12,
  };

  const createIncome = async (key: string, income: IncomeBody) => {
    ids[key] = await api.create('/v1/income-sources', {
      ...income,
      amount: toCents(income.amount),
    });
  };

  const moveNewVersionsTo = async (createdAt: Date) => {
    const where = { createdAt: { gte: seedStart } };
    await prisma.recurringChargeHistory.updateMany({
      where,
      data: { createdAt },
    });
    await prisma.incomeSourceHistory.updateMany({ where, data: { createdAt } });
  };

  for (let monthsAgo = MONTHS_OF_HISTORY - 1; monthsAgo >= 0; monthsAgo--) {
    const date = new Date(
      seedStart.getFullYear(),
      seedStart.getMonth() - monthsAgo,
      1,
    );
    if (monthsAgo === MONTHS_OF_HISTORY - 1) {
      await createIncome('salary', { name: 'Salary', amount: 2400 });
      await createCharge('loyer', loyer);
      await createCharge('autoInsurance', {
        name: 'Car insurance',
        amount: 45,
        type: 'AUTOMATIC',
        dueDay: 8,
      });
      await createCharge('internet', internet);
      await createCharge('gym', {
        name: 'Gym membership',
        amount: 30,
        type: 'MANUAL',
      });
      await createCharge('groceries', {
        name: 'Groceries',
        amount: 250,
        type: 'MANUAL',
      });
      await createCharge('unexpected', {
        name: 'Unexpected',
        amount: 100,
        type: 'MANUAL',
      });
      await createCharge('homeInsurance', {
        name: 'Home insurance',
        amount: 18,
        type: 'AUTOMATIC',
        dueDay: 5,
      });
    }
    if (monthsAgo === 10) {
      await createIncome('sideJob', {
        name: 'Side job',
        amount: 180,
        expectedDay: 5,
      });
      await createCharge('streaming', {
        name: 'Streaming subscription',
        amount: 13.49,
        type: 'MANUAL',
      });
    }
    // Rent increase.
    if (monthsAgo === 6) {
      await api.put(
        `/v1/recurring-charges/${ids.loyer}`,
        toBody({ ...loyer, amount: 680 }),
      );
    }
    // Switched internet offer.
    if (monthsAgo === 4) {
      await api.put(
        `/v1/recurring-charges/${ids.internet}`,
        toBody({ ...internet, amount: 32 }),
      );
    }
    // Stops appearing in later months; past months keep their line item.
    if (monthsAgo === 2) {
      await api.patch(`/v1/recurring-charges/${ids.homeInsurance}/deactivate`);
    }

    // The current month keeps today's date.
    if (monthsAgo > 0) await moveNewVersionsTo(date);

    await receiveIncome(api, ids.salary, date, {
      amount:
        rng() < 0.15
          ? randomAmount(rng, 2700, 3100) // occasional bonus month
          : randomAmount(rng, 2200, 2550),
      day: 2,
    });
    // The current month is still waiting for this one.
    if (ids.sideJob && monthsAgo > 0) {
      await receiveIncome(api, ids.sideJob, date, {
        amount: randomAmount(rng, 150, 220),
        day: 5,
      });
    }
  }
}

async function receiveIncome(
  api: ApiClient,
  incomeSourceId: string,
  budgetMonth: Date,
  { amount, day }: { amount: number; day: number },
): Promise<void> {
  const year = budgetMonth.getFullYear();
  const month = budgetMonth.getMonth() + 1;
  await api.put(`/v1/income-sources/${incomeSourceId}/received-incomes`, {
    year,
    month,
    amount: toCents(amount),
    receivedAt: capAtYesterday(new Date(year, month - 1, day)).toISOString(),
  });
}

// The day can fall after today in the current month.
function capAtYesterday(date: Date): Date {
  const latest = yesterday();
  return date > latest ? latest : date;
}
