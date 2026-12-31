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
    const budget = monthlyBudgetFor([rent], sources, { year: 2027, month: 1 });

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
    const budget = monthlyBudgetFor([rent], [source('salary', null)], {
      year: 2027,
      month: 1,
    });

    // Assert
    expect([budget.receivedAmount, budget.savedAmount]).toEqual([0, 0]);
    expect(budget.incomes[0].expectedAmount).toBe(150000);
  });
});
