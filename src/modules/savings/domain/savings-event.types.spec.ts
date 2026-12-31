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
});
