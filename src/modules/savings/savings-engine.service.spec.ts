import { computeBalances, SavingsHistoryItem } from './savings-engine.service';

function item(overrides: Partial<SavingsHistoryItem>): SavingsHistoryItem {
  return {
    id: 'item',
    kind: 'WITHDRAWAL',
    source: 'CASH',
    amount: 1000,
    details: { type: 'MANUAL', label: 'test' },
    isSettled: true,
    date: new Date('2026-01-01'),
    createdAt: new Date('2026-01-01'),
    ...overrides,
  };
}

describe('computeBalances', () => {
  it('counts settled movements in the balances and nothing in the pocket', () => {
    const balances = computeBalances([
      item({ kind: 'ADDITION', source: 'BANK', amount: 5000 }),
      item({ kind: 'WITHDRAWAL', source: 'CASH', amount: 2000 }),
    ]);

    expect(balances).toEqual({
      bank: 5000,
      cash: -2000,
      total: 3000,
      inPocket: 0,
    });
  });

  it('moves a withdrawal from savings to the pocket until it is handed over', () => {
    // 100 € taken out of cash savings, not handed over yet.
    const balances = computeBalances([
      item({ kind: 'ADDITION', source: 'CASH', amount: 10000 }),
      item({
        kind: 'WITHDRAWAL',
        source: 'CASH',
        amount: 10000,
        isSettled: false,
      }),
    ]);

    expect(balances.cash).toBe(0);
    expect(balances.inPocket).toBe(10000);
  });

  it('does not credit an unsettled addition to savings but counts it in the pocket', () => {
    // A repayment received in cash, not deposited yet.
    const balances = computeBalances([
      item({
        kind: 'ADDITION',
        source: 'CASH',
        amount: 4000,
        isSettled: false,
      }),
    ]);

    expect(balances.cash).toBe(0);
    expect(balances.total).toBe(0);
    expect(balances.inPocket).toBe(4000);
  });

  it('adds both directions in the pocket and keeps the bank and cash apart', () => {
    const balances = computeBalances([
      item({
        kind: 'WITHDRAWAL',
        source: 'BANK',
        amount: 3000,
        isSettled: false,
      }),
      item({
        kind: 'ADDITION',
        source: 'CASH',
        amount: 2000,
        isSettled: false,
      }),
    ]);

    expect(balances).toEqual({
      bank: -3000,
      cash: 0,
      total: -3000,
      inPocket: 5000,
    });
  });

  it('gives back the amount to savings once a deposited addition is settled', () => {
    const before = computeBalances([
      item({
        kind: 'ADDITION',
        source: 'CASH',
        amount: 4000,
        isSettled: false,
      }),
    ]);
    const after = computeBalances([
      item({ kind: 'ADDITION', source: 'CASH', amount: 4000, isSettled: true }),
    ]);

    expect(before.cash).toBe(0);
    expect(after.cash).toBe(4000);
    expect(after.inPocket).toBe(0);
  });
});
