import { PrismaService } from '@libs/db/prisma.service';
import { computeBalances, SavingsEngine } from './savings-engine.service';

const createdAt = new Date('2026-12-01T12:00:00Z');

function version(amount: number, overrides = {}) {
  return {
    id: `version-${amount}`,
    name: 'Name',
    amount,
    type: 'AUTOMATIC',
    dueDay: null,
    expectedDay: null,
    isActive: true,
    appliesToCreationMonth: true,
    createdAt,
    ...overrides,
  };
}

function engineWith(data: {
  charges?: unknown[];
  incomeSources?: unknown[];
  manualEvents?: unknown[];
}) {
  const none = { findMany: jest.fn().mockResolvedValue([]) };
  const incomeSource = {
    findMany: jest.fn().mockResolvedValue(data.incomeSources ?? []),
  };
  const prisma = {
    debt: none,
    repayment: none,
    expensePayer: none,
    vehicle: none,
    chargeWithdrawal: none,
    savingsTransfer: none,
    manualSavingsEvent: {
      findMany: jest.fn().mockResolvedValue(data.manualEvents ?? []),
    },
    recurringCharge: {
      findMany: jest.fn().mockResolvedValue(data.charges ?? []),
    },
    incomeSource,
  };
  return {
    engine: new SavingsEngine(prisma as unknown as PrismaService),
    incomeSource,
  };
}

function salary(received: unknown[]) {
  return { id: 'salary', history: [version(150000)], received };
}

describe('SavingsEngine monthly savings', () => {
  it('adds the rest of a received income to the bank savings', async () => {
    // Arrange
    const receivedAt = new Date('2026-12-29');
    const { engine } = engineWith({
      charges: [{ id: 'rent', history: [version(80000)] }],
      incomeSources: [
        salary([{ year: 2027, month: 1, amount: 150000, receivedAt }]),
      ],
    });

    // Act
    const history = await engine.getHistory('user');

    // Assert
    expect(history).toEqual([
      {
        id: 'budget-2027-1-salary',
        kind: 'ADDITION',
        source: 'BANK',
        amount: 70000,
        details: {
          type: 'BUDGET',
          year: 2027,
          month: 1,
          incomeNames: ['Name'],
        },
        isSettled: true,
        date: receivedAt,
        createdAt: receivedAt,
      },
    ]);
  });

  it('lowers the savings of the month when a charge is added after the payday', async () => {
    // Arrange
    const incomeSources = [
      salary([
        {
          year: 2026,
          month: 12,
          amount: 150000,
          receivedAt: new Date('2026-12-09'),
        },
      ]),
    ];
    const rent = { id: 'rent', history: [version(80000)] };
    const insurance = {
      id: 'insurance',
      history: [version(30000, { createdAt: new Date('2026-12-13') })],
    };
    const before = engineWith({ charges: [rent], incomeSources }).engine;
    const after = engineWith({
      charges: [rent, insurance],
      incomeSources,
    }).engine;

    // Act
    const balances = [
      await before.getBalances('user'),
      await after.getBalances('user'),
    ];

    // Assert
    expect(balances.map((b) => b.bank)).toEqual([70000, 40000]);
  });

  it('computes each month on its own, a short month never eats another one', async () => {
    // Arrange
    const { engine } = engineWith({
      charges: [{ id: 'rent', history: [version(80000)] }],
      incomeSources: [
        salary([
          {
            year: 2026,
            month: 12,
            amount: 50000,
            receivedAt: new Date('2026-12-05'),
          },
          {
            year: 2027,
            month: 1,
            amount: 150000,
            receivedAt: new Date('2027-01-05'),
          },
        ]),
      ],
    });

    // Act
    const history = await engine.getHistory('user');

    // Assert
    expect(history.map((h) => [h.id, h.amount])).toEqual([
      ['budget-2027-1-salary', 70000],
    ]);
  });

  it('adds up with the manual movements', async () => {
    // Arrange
    const { engine } = engineWith({
      incomeSources: [
        salary([
          {
            year: 2026,
            month: 12,
            amount: 150000,
            receivedAt: new Date('2026-12-05'),
          },
        ]),
      ],
      manualEvents: [
        {
          id: 'manual',
          kind: 'WITHDRAWAL',
          source: 'BANK',
          amount: 3000,
          label: 'Food',
          isSettled: true,
          date: new Date('2026-12-20'),
          createdAt,
        },
      ],
    });

    // Act
    const history = await engine.getHistory('user');

    // Assert
    expect(computeBalances(history).bank).toBe(147000);
    expect(history.map((h) => h.details.type)).toEqual(['MANUAL', 'BUDGET']);
  });

  it('only reads the income sources of the user, deleted ones included', async () => {
    // Arrange
    const { engine, incomeSource } = engineWith({});

    // Act
    const history = await engine.getHistory('user');

    // Assert
    expect(history).toEqual([]);
    expect(incomeSource.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'user' } }),
    );
  });
});
