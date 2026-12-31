import { PrismaService } from '@libs/db/prisma.service';
import { SavingsEngine, computeBalances } from './savings-engine.service';

const date = new Date('2026-12-28');

const opening = {
  id: 'opening',
  kind: 'ADDITION',
  source: 'CASH',
  amount: 30000,
  label: 'Opening',
  isSettled: true,
  date: new Date('2026-01-01'),
  createdAt: new Date('2026-01-01'),
};

const marketMoney = {
  id: 'withdrawal',
  source: 'BANK',
  amount: 5000,
  note: 'Market',
  isSettled: true,
  date,
  createdAt: date,
  recurringCharge: { id: 'groceries', history: [{ name: 'Groceries' }] },
};

const toTheBank = {
  id: 'transfer',
  from: 'CASH',
  amount: 10000,
  note: null,
  isSettled: true,
  date,
  createdAt: date,
};

function historyOf(data: {
  manualEvents?: unknown[];
  withdrawals?: unknown[];
  transfers?: unknown[];
}) {
  const rows = (found: unknown[] = []) => ({
    findMany: jest.fn().mockResolvedValue(found),
  });
  const prisma = {
    debt: rows(),
    repayment: rows(),
    expensePayer: rows(),
    vehicle: rows(),
    incomeSource: rows(),
    recurringCharge: rows(),
    manualSavingsEvent: rows(data.manualEvents),
    chargeWithdrawal: rows(data.withdrawals),
    savingsTransfer: rows(data.transfers),
  };
  return new SavingsEngine(prisma as unknown as PrismaService).getHistory(
    'user',
  );
}

describe('SavingsEngine withdrawal for a charge', () => {
  it('names the withdrawal after its charge and keeps the note', async () => {
    // Act
    const history = await historyOf({ withdrawals: [marketMoney] });

    // Assert
    expect(history).toEqual([
      {
        id: 'withdrawal',
        kind: 'WITHDRAWAL',
        source: 'BANK',
        amount: 5000,
        details: {
          type: 'CHARGE',
          recurringChargeId: 'groceries',
          chargeName: 'Groceries',
          label: 'Market',
        },
        isSettled: true,
        date,
        createdAt: date,
      },
    ]);
  });

  it('keeps money taken from the bank in the pocket until it is spent', async () => {
    // Act
    const history = await historyOf({
      withdrawals: [{ ...marketMoney, isSettled: false }],
    });

    // Assert
    expect(computeBalances(history)).toEqual({
      bank: -5000,
      cash: 0,
      total: -5000,
      inPocket: 5000,
    });
  });
});

describe('SavingsEngine transfer', () => {
  it('keeps the money in the pocket until it arrives', async () => {
    // Act
    const history = await historyOf({
      manualEvents: [opening],
      transfers: [{ ...toTheBank, isSettled: false }],
    });

    // Assert
    expect(computeBalances(history)).toEqual({
      bank: 0,
      cash: 20000,
      total: 20000,
      inPocket: 10000,
    });
  });

  it('moves the money once arrived, the total is unchanged', async () => {
    // Act
    const history = await historyOf({
      manualEvents: [opening],
      transfers: [toTheBank],
    });

    // Assert
    expect(computeBalances(history)).toEqual({
      bank: 10000,
      cash: 20000,
      total: 30000,
      inPocket: 0,
    });
  });

  it('shows one entry on each side, from the bank as well', async () => {
    // Act
    const history = await historyOf({
      transfers: [{ ...toTheBank, from: 'BANK' }],
    });

    // Assert
    const details = { type: 'TRANSFER', from: 'BANK', to: 'CASH' };
    expect(history).toEqual([
      expect.objectContaining({
        id: 'transfer',
        kind: 'WITHDRAWAL',
        source: 'BANK',
        details,
      }),
      expect.objectContaining({
        id: 'transfer-arrival',
        kind: 'ADDITION',
        source: 'CASH',
        details,
      }),
    ]);
  });
});
