import { SavingsHistoryItem } from '@modules/savings/savings-engine.service';
import { takenBackForMonth } from './taken-back-for-month';

const november = { year: 2026, month: 11 };

function item(overrides: Partial<SavingsHistoryItem>): SavingsHistoryItem {
  const date = new Date('2026-11-15');
  return {
    id: 'item',
    kind: 'WITHDRAWAL',
    source: 'BANK',
    amount: 1000,
    details: { type: 'MANUAL', label: 'Balancing' },
    isSettled: true,
    date,
    createdAt: date,
    ...overrides,
  };
}

function charge(id: string, amount: number, date = '2026-11-15') {
  return item({
    amount,
    date: new Date(date),
    details: { type: 'CHARGE', recurringChargeId: id, chargeName: id },
  });
}

describe('takenBackForMonth', () => {
  it('groups the withdrawals by charge, biggest first', () => {
    // Act
    const takenBack = takenBackForMonth(
      [charge('food', 3000), charge('gifts', 5000), charge('food', 6000)],
      november,
    );

    // Assert
    expect(takenBack).toEqual([
      { recurringChargeId: 'food', label: 'food', amount: 9000 },
      { recurringChargeId: 'gifts', label: 'gifts', amount: 5000 },
    ]);
  });

  it('keeps two charges with the same name apart', () => {
    // Arrange
    const details = { type: 'CHARGE' as const, chargeName: 'Insurance' };

    // Act
    const takenBack = takenBackForMonth(
      [
        item({ details: { ...details, recurringChargeId: 'car' } }),
        item({ details: { ...details, recurringChargeId: 'home' } }),
      ],
      november,
    );

    // Assert
    expect(takenBack).toHaveLength(2);
  });

  it('puts every withdrawal without a reason together', () => {
    // Act
    const takenBack = takenBackForMonth(
      [
        item({ amount: 2000 }),
        item({ amount: 500, details: { type: 'MANUAL', label: 'Other' } }),
      ],
      november,
    );

    // Assert
    expect(takenBack).toEqual([
      { recurringChargeId: null, label: null, amount: 2500 },
    ]);
  });

  it('counts money taken out but not spent yet', () => {
    // Act
    const takenBack = takenBackForMonth([item({ isSettled: false })], november);

    // Assert
    expect(takenBack[0].amount).toBe(1000);
  });

  it('ignores additions, transfers, loans and cars', () => {
    // Act
    const takenBack = takenBackForMonth(
      [
        item({ kind: 'ADDITION' }),
        item({
          kind: 'TRANSFER',
          details: { type: 'TRANSFER', from: 'BANK', to: 'CASH' },
        }),
        item({ details: { type: 'DEBT', contactName: 'Jules' } }),
        item({
          details: {
            type: 'VEHICLE_EXPENSE',
            expenseLabel: 'Tyres',
            vehicleName: 'Clio',
          },
        }),
      ],
      november,
    );

    // Assert
    expect(takenBack).toEqual([]);
  });

  it('only counts its own month, in Paris time', () => {
    // Act
    const takenBack = takenBackForMonth(
      [
        charge('before', 1, '2026-10-31T12:00:00Z'),
        charge('first', 2, '2026-10-31T23:30:00Z'),
        charge('last', 3, '2026-11-30T22:30:00Z'),
        charge('after', 4, '2026-11-30T23:30:00Z'),
        charge('last-year', 5, '2025-11-15T12:00:00Z'),
      ],
      november,
    );

    // Assert
    expect(takenBack.map(({ label }) => label)).toEqual(['last', 'first']);
  });
});
