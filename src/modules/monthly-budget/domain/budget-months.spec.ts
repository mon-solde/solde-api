import { budgetMonths } from './budget-months';

const now = new Date('2026-12-30T12:00:00Z');

function item(
  createdAt: string,
  appliesToCreationMonth = true,
  isActive = true,
) {
  return {
    history: [
      { createdAt: new Date(createdAt), appliesToCreationMonth, isActive },
    ],
  };
}

describe('budgetMonths', () => {
  it('goes from the first month that counts to the next one', () => {
    // Arrange
    const charges = [
      item('2026-11-15T12:00:00Z'),
      item('2026-10-15T12:00:00Z'),
    ];

    // Act
    const months = budgetMonths(charges, [], now);

    // Assert
    expect(months).toEqual([
      { year: 2026, month: 10 },
      { year: 2026, month: 11 },
      { year: 2026, month: 12 },
      { year: 2027, month: 1 },
    ]);
  });

  it('starts the month after when the box was not ticked', () => {
    // Arrange
    const charges = [item('2026-11-15T12:00:00Z', false)];

    // Act
    const months = budgetMonths(charges, [], now);

    // Assert
    expect(months[0]).toEqual({ year: 2026, month: 12 });
  });

  it('starts with an income source older than the charges', () => {
    // Arrange
    const sources = [{ ...item('2026-11-01T12:00:00Z'), received: [] }];

    // Act
    const months = budgetMonths([item('2026-12-01T12:00:00Z')], sources, now);

    // Assert
    expect(months[0]).toEqual({ year: 2026, month: 11 });
  });

  it('starts with the first received income, even older than its source', () => {
    // Arrange
    const sources = [
      {
        ...item('2026-12-01T12:00:00Z'),
        received: [{ year: 2026, month: 9 }],
      },
    ];

    // Act
    const months = budgetMonths([], sources, now);

    // Assert
    expect(months[0]).toEqual({ year: 2026, month: 9 });
  });

  it('never hides an income already received for a later month', () => {
    // Arrange
    const sources = [
      {
        ...item('2026-12-01T12:00:00Z'),
        received: [{ year: 2027, month: 3 }],
      },
    ];

    // Act
    const months = budgetMonths([], sources, now);

    // Assert
    expect(months[months.length - 1]).toEqual({ year: 2027, month: 3 });
  });

  it('gives the current month and the next one to a new user', () => {
    // Act
    const months = budgetMonths([], [], now);

    // Assert
    expect(months).toEqual([
      { year: 2026, month: 12 },
      { year: 2027, month: 1 },
    ]);
  });

  it('keeps the current month when everything only starts the next one', () => {
    // Arrange
    const charges = [item('2026-12-15T12:00:00Z', false)];

    // Act
    const months = budgetMonths(charges, [], now);

    // Assert
    expect(months[0]).toEqual({ year: 2026, month: 12 });
  });

  it('opens the next month at midnight in Paris, not in UTC', () => {
    // Arrange
    const newYearInParis = new Date('2026-12-31T23:30:00Z');

    // Act
    const months = budgetMonths([], [], newYearInParis);

    // Assert
    expect(months).toEqual([
      { year: 2027, month: 1 },
      { year: 2027, month: 2 },
    ]);
  });
});
