import { searchableText } from './savings-event.types';

describe('searchableText', () => {
  it('finds the savings of a month by the incomes behind them', () => {
    // Arrange
    const details = {
      type: 'BUDGET' as const,
      year: 2026,
      month: 12,
      incomeNames: ['Bonus', 'Salary'],
    };

    // Act
    const text = searchableText(details);

    // Assert
    expect(text).toBe('Bonus Salary');
  });

  it('finds a withdrawal by its charge and by its precision', () => {
    // Arrange
    const details = {
      type: 'CHARGE' as const,
      recurringChargeId: 'unexpected',
      chargeName: 'Unexpected',
    };

    // Act
    const texts = [
      searchableText(details),
      searchableText({ ...details, label: 'Headphones' }),
      searchableText({
        type: 'TRANSFER',
        from: 'CASH',
        to: 'BANK',
        label: 'Post office',
      }),
    ];

    // Assert
    expect(texts).toEqual([
      'Unexpected',
      'Unexpected Headphones',
      'transfert Post office',
    ]);
  });
});
