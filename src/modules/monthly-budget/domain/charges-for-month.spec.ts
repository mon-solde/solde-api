import { chargesForMonth } from './charges-for-month';

const SEPTEMBER = { year: 2026, month: 9 };
const OCTOBER = { year: 2026, month: 10 };

function version(
  id: string,
  createdAt: string,
  amount: number,
  isActive: boolean,
) {
  return {
    id,
    createdAt: new Date(createdAt),
    name: 'Netflix',
    amount,
    type: 'AUTOMATIC' as const,
    dueDay: 15,
    isActive,
    appliesToCreationMonth: false,
  };
}

describe('chargesForMonth', () => {
  it('returns each charge at the price that counts for the month', () => {
    // Arrange
    const charges = [
      {
        id: 'netflix',
        history: [
          version('v1', '2026-08-10T10:00:00+02:00', 3000, true),
          version('v2', '2026-09-10T10:00:00+02:00', 3500, true),
        ],
      },
    ];

    // Act
    const september = chargesForMonth(charges, SEPTEMBER);
    const october = chargesForMonth(charges, OCTOBER);

    // Assert
    expect(september).toEqual([
      {
        id: 'v1',
        recurringChargeId: 'netflix',
        label: 'Netflix',
        amount: 3000,
        type: 'AUTOMATIC',
        dueDay: 15,
      },
    ]);
    expect(october.map((c) => c.amount)).toEqual([3500]);
  });

  it('leaves out charges that are paused or not started yet', () => {
    // Arrange
    const charges = [
      {
        id: 'paused',
        history: [
          version('v1', '2026-07-10T10:00:00+02:00', 3000, true),
          version('v2', '2026-08-10T10:00:00+02:00', 3000, false),
        ],
      },
      {
        id: 'not-started',
        history: [version('v3', '2026-09-10T10:00:00+02:00', 1000, true)],
      },
      {
        id: 'counted',
        history: [version('v4', '2026-08-10T10:00:00+02:00', 500, true)],
      },
    ];

    // Act
    const september = chargesForMonth(charges, SEPTEMBER);

    // Assert
    expect(september.map((c) => c.recurringChargeId)).toEqual(['counted']);
  });

  it('returns nothing without any charge', () => {
    // Act
    const september = chargesForMonth([], SEPTEMBER);

    // Assert
    expect(september).toEqual([]);
  });
});
