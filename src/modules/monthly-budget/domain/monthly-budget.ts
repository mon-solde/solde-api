import { BudgetMonth } from '@libs/versioning/version-for-month';
import {
  ChargeForMonth,
  chargesForMonth,
  VersionedCharge,
} from './charges-for-month';
import {
  IncomeForMonth,
  incomesForMonth,
  VersionedIncomeSource,
} from './incomes-for-month';
import { savingsForMonth } from './savings-for-month';

export interface MonthlyBudget extends BudgetMonth {
  receivedAmount: number;
  savedAmount: number;
  recurringCharges: ChargeForMonth[];
  incomes: IncomeForMonth[];
}

// A month is never stored: everything in it is computed from the versions of
// the charges and incomes, and from what was really received.
export function monthlyBudgetFor(
  charges: readonly VersionedCharge[],
  incomeSources: readonly VersionedIncomeSource[],
  { year, month }: BudgetMonth,
): MonthlyBudget {
  const recurringCharges = chargesForMonth(charges, { year, month });
  const incomes = incomesForMonth(incomeSources, { year, month });
  const savings = savingsForMonth(incomes, recurringCharges);

  return {
    year,
    month,
    receivedAmount: incomes.reduce(
      (total, income) => total + (income.receivedAmount ?? 0),
      0,
    ),
    savedAmount: savings.reduce((total, saving) => total + saving.amount, 0),
    recurringCharges,
    incomes,
  };
}
