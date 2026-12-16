import { DebtEntity } from './debt.entity';

// 471,12 € lent, with two repayments received but maybe not deposited yet.
function lentDebt(repayments: { amount: number; isSettled: boolean }[]) {
  const debt = DebtEntity.createManual({
    lenderId: 'owner',
    borrowerId: 'camille',
    amount: 47112,
    date: new Date('2026-12-05'),
    isSettled: true,
  });
  for (const repayment of repayments) {
    debt.addRepayment({
      date: new Date('2026-12-16'),
      source: 'CASH',
      ...repayment,
    });
  }
  return debt;
}

describe('DebtEntity repayments', () => {
  it('leaves the debt untouched while its repayments are not deposited', () => {
    const debt = lentDebt([
      { amount: 2300, isSettled: false },
      { amount: 2078, isSettled: false },
    ]);

    expect(debt.totalRepaid).toBe(0);
    expect(debt.remaining).toBe(47112);
  });

  it('only counts the repayments already deposited', () => {
    const debt = lentDebt([
      { amount: 2300, isSettled: true },
      { amount: 2078, isSettled: false },
    ]);

    expect(debt.totalRepaid).toBe(2300);
    expect(debt.remaining).toBe(44812);
  });

  it('does not close a debt fully covered by an undeposited repayment', () => {
    const debt = lentDebt([{ amount: 47112, isSettled: false }]);

    expect(debt.isRepaid).toBe(false);
    expect(debt.remaining).toBe(47112);
  });

  it('closes the debt once that repayment is deposited', () => {
    const debt = lentDebt([{ amount: 47112, isSettled: true }]);

    expect(debt.isRepaid).toBe(true);
    expect(debt.remaining).toBe(0);
  });
});
