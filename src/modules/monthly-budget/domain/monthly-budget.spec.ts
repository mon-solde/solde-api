import { SavingsHistoryItem } from '@modules/savings/savings-engine.service';
import { monthlyBudgetFor } from './monthly-budget';

const createdAt = new Date('2026-12-01T12:00:00Z');
const base = { createdAt, isActive: true, appliesToCreationMonth: true };

const rent = {
  id: 'rent',
  history: [
    {
      ...base,
      id: 'v1',
      name: 'Rent',
      amount: 80000,
      type: 'AUTOMATIC' as const,
      dueDay: 5,
    },
  ],
};

function source(id: string, received: number | null) {
  return {
    id,
    history: [{ ...base, name: id, amount: 150000, expectedDay: null }],
    received:
      received === null
        ? []
        : [{ year: 2027, month: 1, amount: received, receivedAt: createdAt }],
  };
}

describe('monthlyBudgetFor', () => {
  it('gives the charges, the incomes, what was received and what is saved', () => {
    // Arrange
    const sources = [source('salary', 150000), source('bonus', 17000)];

    // Act
    const budget = monthlyBudgetFor(
      [rent],
      sources,
      [],
      { year: 2027, month: 1 },
      createdAt,
    );

    // Assert
    expect(budget).toMatchObject({
      year: 2027,
      month: 1,
      receivedAmount: 167000,
      savedAmount: 87000,
      recurringCharges: [{ label: 'Rent', amount: 80000 }],
      incomes: [{ incomeSourceId: 'salary' }, { incomeSourceId: 'bonus' }],
    });
  });

  it('counts nothing received nor saved while the income is only expected', () => {
    // Act
    const budget = monthlyBudgetFor(
      [rent],
      [source('salary', null)],
      [],
      { year: 2027, month: 1 },
      createdAt,
    );

    // Assert
    expect([budget.receivedAmount, budget.savedAmount]).toEqual([0, 0]);
    expect(budget.incomes[0].expectedAmount).toBe(150000);
  });

  describe('net saved amount', () => {
    const january = { year: 2027, month: 1 };
    const inJanuary = new Date('2027-01-31T12:00:00Z');
    const inFebruary = new Date('2027-01-31T23:30:00Z');

    function withdrawal(amount: number, date = '2027-01-15') {
      return {
        kind: 'WITHDRAWAL',
        amount,
        details: { type: 'MANUAL', label: '' },
        date: new Date(date),
      } as SavingsHistoryItem;
    }

    it('is what stays once the money taken back is removed', () => {
      // Act
      const budget = monthlyBudgetFor(
        [rent],
        [source('salary', 150000)],
        [withdrawal(20000)],
        january,
        inFebruary,
      );

      // Assert
      expect(budget).toMatchObject({
        savedAmount: 70000,
        takenBackAmount: 20000,
        netSavedAmount: 50000,
      });
    });

    it.each([
      ['more was taken back than saved', 150000, 90000, -20000],
      ['the charges were not covered', 60000, 5000, -25000],
      ['nothing was received', null, 0, -80000],
    ])('is negative when %s', (_, received, takenBack, expected) => {
      // Act
      const budget = monthlyBudgetFor(
        [rent],
        [source('salary', received)],
        takenBack ? [withdrawal(takenBack)] : [],
        january,
        inFebruary,
      );

      // Assert
      expect(budget.netSavedAmount).toBe(expected);
    });

    it('is unknown until the month is over, but not what was taken back', () => {
      // Act
      const budget = monthlyBudgetFor(
        [rent],
        [source('salary', 150000)],
        [withdrawal(20000)],
        january,
        inJanuary,
      );

      // Assert
      expect(budget).toMatchObject({
        takenBackAmount: 20000,
        netSavedAmount: null,
      });
    });

    it.each([
      [9, null, 0, 0],
      [10, 500, 500, 1],
    ])(
      'starts in October 2026 (month %i)',
      (month, takenBackAmount, taken, reasons) => {
        // Act
        const budget = monthlyBudgetFor(
          [],
          [],
          [withdrawal(500, `2026-${String(month).padStart(2, '0')}-15`)],
          { year: 2026, month },
          inFebruary,
        );

        // Assert
        expect(budget.takenBackAmount).toBe(takenBackAmount);
        expect(budget.netSavedAmount).toBe(
          takenBackAmount === null ? null : -taken,
        );
        expect(budget.takenBack).toHaveLength(reasons);
      },
    );
  });
});
