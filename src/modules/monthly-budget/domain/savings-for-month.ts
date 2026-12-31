import { ChargeForMonth } from './charges-for-month';
import { IncomeForMonth } from './incomes-for-month';

export interface SavingsForMonth {
  // The income whose arrival put this amount aside.
  incomeSourceId: string;
  // Every income received since the previous savings of the month: the first
  // ones may only have paid charges, but they helped too.
  incomeNames: string[];
  amount: number;
  date: Date;
}

// Savings of a month = received - charges, never below 0. The first incomes
// received cover the charges, so each amount is dated by the income that
// really made it available.
export function savingsForMonth(
  incomes: readonly IncomeForMonth[],
  charges: readonly ChargeForMonth[],
): SavingsForMonth[] {
  let uncovered = charges.reduce((total, charge) => total + charge.amount, 0);
  let incomeNames: string[] = [];

  return incomes
    .flatMap(({ incomeSourceId, label, receivedAmount, receivedAt }) =>
      receivedAmount !== null && receivedAt !== null
        ? [{ incomeSourceId, label, amount: receivedAmount, date: receivedAt }]
        : [],
    )
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .flatMap(({ incomeSourceId, label, amount, date }) => {
      const covering = Math.min(uncovered, amount);
      uncovered -= covering;
      incomeNames = [...incomeNames, label];
      if (amount === covering) return [];

      const saving = {
        incomeSourceId,
        incomeNames,
        amount: amount - covering,
        date,
      };
      incomeNames = [];
      return [saving];
    });
}
