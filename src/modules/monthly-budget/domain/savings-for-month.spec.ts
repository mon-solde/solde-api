import { ChargeForMonth } from './charges-for-month';
import { IncomeForMonth } from './incomes-for-month';
import { savingsForMonth } from './savings-for-month';

function charge(amount: number): ChargeForMonth {
  return {
    id: `version-${amount}`,
    recurringChargeId: `charge-${amount}`,
    label: 'Charge',
    amount,
    type: 'AUTOMATIC',
    dueDay: null,
  };
}

function received(
  incomeSourceId: string,
  receivedAmount: number,
  day: string,
): IncomeForMonth {
  return {
    incomeSourceId,
    label: incomeSourceId,
    expectedAmount: null,
    expectedDay: null,
    receivedAmount,
    receivedAt: new Date(day),
  };
}

function expected(incomeSourceId: string): IncomeForMonth {
  return {
    incomeSourceId,
    label: 'Income',
    expectedAmount: 150000,
    expectedDay: null,
    receivedAmount: null,
    receivedAt: null,
  };
}

describe('savingsForMonth', () => {
  it('saves what is left of the received income once the charges are covered', () => {
    // Arrange
    const incomes = [received('salary', 150000, '2027-01-05')];

    // Act
    const savings = savingsForMonth(incomes, [charge(60000), charge(20000)]);

    // Assert
    expect(savings).toEqual([
      {
        incomeSourceId: 'salary',
        incomeNames: ['salary'],
        amount: 70000,
        date: new Date('2027-01-05'),
      },
    ]);
  });

  it('saves nothing while the income is only expected', () => {
    // Arrange
    const incomes = [expected('salary')];

    // Act
    const savings = savingsForMonth(incomes, [charge(60000)]);

    // Assert
    expect(savings).toEqual([]);
  });

  it('saves nothing when the charges are higher than the income', () => {
    // Arrange
    const incomes = [received('salary', 50000, '2027-01-05')];

    // Act
    const savings = savingsForMonth(incomes, [charge(60000)]);

    // Assert
    expect(savings).toEqual([]);
  });

  it('saves nothing when the charges take exactly the whole income', () => {
    // Arrange
    const incomes = [received('salary', 60000, '2027-01-05')];

    // Act
    const savings = savingsForMonth(incomes, [charge(60000)]);

    // Assert
    expect(savings).toEqual([]);
  });

  it('saves the whole income when there is no charge', () => {
    // Arrange
    const incomes = [received('salary', 60000, '2027-01-05')];

    // Act
    const savings = savingsForMonth(incomes, []);

    // Assert
    expect(savings.map((s) => s.amount)).toEqual([60000]);
  });

  it('counts the charges only once when there are several incomes', () => {
    // Arrange
    const incomes = [
      received('salary', 150000, '2027-01-03'),
      received('bonus', 17000, '2027-01-05'),
    ];

    // Act
    const savings = savingsForMonth(incomes, [charge(80000)]);

    // Assert
    expect(savings.map((s) => [s.incomeSourceId, s.amount])).toEqual([
      ['salary', 70000],
      ['bonus', 17000],
    ]);
  });

  it('covers the charges with the first income received, whatever the list order', () => {
    // Arrange
    const incomes = [
      received('salary', 150000, '2027-01-07'),
      received('bonus', 17000, '2027-01-05'),
    ];

    // Act
    const savings = savingsForMonth(incomes, [charge(80000)]);

    // Assert
    expect(savings).toEqual([
      {
        incomeSourceId: 'salary',
        incomeNames: ['bonus', 'salary'],
        amount: 87000,
        date: new Date('2027-01-07'),
      },
    ]);
  });

  it('names every income that helped, never twice', () => {
    // Arrange
    const third = received('third', 15000, '2027-01-03');
    const bonus = received('bonus', 19000, '2027-01-05');
    const salary = (day: string) => received('salary', 150000, day);
    const namesFor = (incomes: IncomeForMonth[]) =>
      savingsForMonth(incomes, [charge(100000)]).map((s) => [
        s.amount,
        s.incomeNames,
      ]);

    // Act
    const names = {
      salaryFirst: namesFor([third, bonus, salary('2027-01-02')]),
      salarySecond: namesFor([third, bonus, salary('2027-01-04')]),
      salaryLast: namesFor([third, bonus, salary('2027-01-07')]),
    };

    // Assert
    expect(names).toEqual({
      salaryFirst: [
        [50000, ['salary']],
        [15000, ['third']],
        [19000, ['bonus']],
      ],
      salarySecond: [
        [65000, ['third', 'salary']],
        [19000, ['bonus']],
      ],
      salaryLast: [[84000, ['third', 'bonus', 'salary']]],
    });
  });

  it('still names an income that covered exactly all the charges', () => {
    // Arrange
    const incomes = [
      received('bonus', 19000, '2027-01-05'),
      received('salary', 150000, '2027-01-07'),
    ];

    // Act
    const savings = savingsForMonth(incomes, [charge(19000)]);

    // Assert
    expect(savings.map((s) => [s.amount, s.incomeNames])).toEqual([
      [150000, ['bonus', 'salary']],
    ]);
  });

  it('ignores an income still expected next to a received one', () => {
    // Arrange
    const incomes = [
      expected('bonus'),
      received('salary', 150000, '2027-01-07'),
    ];

    // Act
    const savings = savingsForMonth(incomes, [charge(80000)]);

    // Assert
    expect(savings.map((s) => s.amount)).toEqual([70000]);
  });
});
