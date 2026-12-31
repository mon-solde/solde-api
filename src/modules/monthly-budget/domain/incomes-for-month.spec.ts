import { incomesForMonth } from './incomes-for-month';

const AUGUST = { year: 2026, month: 8 };
const SEPTEMBER = { year: 2026, month: 9 };
const OCTOBER = { year: 2026, month: 10 };

function version(
  createdAt: string,
  name: string,
  amount: number,
  isActive: boolean,
) {
  return {
    createdAt: new Date(createdAt),
    name,
    amount,
    expectedDay: null,
    isActive,
    appliesToCreationMonth: false,
  };
}

const JULY_SALARY = version(
  '2026-07-10T10:00:00+02:00',
  'Salary',
  150000,
  true,
);

function received(month: number, amount: number, receivedAt: string) {
  return { year: 2026, month, amount, receivedAt: new Date(receivedAt) };
}

describe('incomesForMonth', () => {
  it('expects the usual amount until the money is received', () => {
    // Arrange
    const sources = [{ id: 'salary', history: [JULY_SALARY], received: [] }];

    // Act
    const september = incomesForMonth(sources, SEPTEMBER);

    // Assert
    expect(september).toEqual([
      {
        incomeSourceId: 'salary',
        label: 'Salary',
        expectedAmount: 150000,
        expectedDay: null,
        receivedAmount: null,
        receivedAt: null,
      },
    ]);
  });

  it('keeps the real amount next to the usual one', () => {
    // Arrange
    const sources = [
      {
        id: 'salary',
        history: [JULY_SALARY],
        received: [received(9, 162000, '2026-09-07')],
      },
    ];

    // Act
    const september = incomesForMonth(sources, SEPTEMBER);
    const october = incomesForMonth(sources, OCTOBER);

    // Assert
    expect(september[0]).toMatchObject({
      expectedAmount: 150000,
      receivedAmount: 162000,
    });
    expect(october[0].receivedAmount).toBeNull();
  });

  it('counts money in the month it funds, not the one it arrived in', () => {
    // Arrange
    const sources = [
      {
        id: 'salary',
        history: [JULY_SALARY],
        received: [received(9, 150000, '2026-08-29')],
      },
    ];

    // Act
    const august = incomesForMonth(sources, AUGUST);
    const september = incomesForMonth(sources, SEPTEMBER);

    // Assert
    expect(august[0].receivedAmount).toBeNull();
    expect(september[0].receivedAmount).toBe(150000);
  });

  it('does not mix up the same month of two years', () => {
    // Arrange
    const sources = [
      {
        id: 'salary',
        history: [JULY_SALARY],
        received: [received(9, 150000, '2026-09-07')],
      },
    ];

    // Act
    const nextYear = incomesForMonth(sources, { year: 2027, month: 9 });

    // Assert
    expect(nextYear[0].receivedAmount).toBeNull();
  });

  it('expects nothing from a paused source', () => {
    // Arrange
    const sources = [
      {
        id: 'salary',
        history: [
          JULY_SALARY,
          version('2026-08-10T10:00:00+02:00', 'Salary', 150000, false),
        ],
        received: [],
      },
    ];

    // Act
    const september = incomesForMonth(sources, SEPTEMBER);

    // Assert
    expect(september).toEqual([]);
  });

  it('still counts money received from a paused source', () => {
    // Arrange
    const sources = [
      {
        id: 'salary',
        history: [
          version('2026-08-10T10:00:00+02:00', 'Last job', 150000, false),
          JULY_SALARY,
        ],
        received: [received(9, 40000, '2026-09-07')],
      },
    ];

    // Act
    const september = incomesForMonth(sources, SEPTEMBER);

    // Assert
    expect(september).toEqual([
      {
        incomeSourceId: 'salary',
        label: 'Last job',
        expectedAmount: null,
        expectedDay: null,
        receivedAmount: 40000,
        receivedAt: new Date('2026-09-07'),
      },
    ]);
  });
});
