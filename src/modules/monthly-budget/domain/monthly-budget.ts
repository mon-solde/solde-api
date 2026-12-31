import {
  BudgetMonth,
  monthsBetween,
  budgetMonthOf,
} from '@libs/versioning/version-for-month';
import { SavingsHistoryItem } from '@modules/savings/savings-engine.service';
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
import { TakenBack, takenBackForMonth } from './taken-back-for-month';

// Before this month, withdrawals were not recorded one by one: they were lumped
// into a single balancing entry, so they say nothing about their own month.
const FIRST_MONTH_WITH_WITHDRAWALS: BudgetMonth = { year: 2026, month: 10 };

export interface MonthlyBudget extends BudgetMonth {
  receivedAmount: number;
  savedAmount: number;
  // null = the withdrawals of this month are not known.
  takenBackAmount: number | null;
  takenBack: TakenBack[];
  // Received - charges - taken back, negative when the month lost money.
  // null = not known, or the month is not over.
  netSavedAmount: number | null;
  recurringCharges: ChargeForMonth[];
  incomes: IncomeForMonth[];
}

// A month is never stored: everything in it is computed from the versions of
// the charges and incomes, and from what was really received.
export function monthlyBudgetFor(
  charges: readonly VersionedCharge[],
  incomeSources: readonly VersionedIncomeSource[],
  savingsHistory: readonly SavingsHistoryItem[],
  { year, month }: BudgetMonth,
  now: Date,
): MonthlyBudget {
  const recurringCharges = chargesForMonth(charges, { year, month });
  const incomes = incomesForMonth(incomeSources, { year, month });
  const savings = savingsForMonth(incomes, recurringCharges);

  const receivedAmount = incomes.reduce(
    (total, income) => total + (income.receivedAmount ?? 0),
    0,
  );
  const chargesAmount = recurringCharges.reduce(
    (total, charge) => total + charge.amount,
    0,
  );

  const hasWithdrawals =
    monthsBetween(FIRST_MONTH_WITH_WITHDRAWALS, { year, month }) >= 0;
  const takenBack = hasWithdrawals
    ? takenBackForMonth(savingsHistory, { year, month })
    : [];
  const takenBackAmount = takenBack.reduce(
    (total, { amount }) => total + amount,
    0,
  );
  const isOver = monthsBetween({ year, month }, budgetMonthOf(now)) > 0;

  return {
    year,
    month,
    receivedAmount,
    savedAmount: savings.reduce((total, saving) => total + saving.amount, 0),
    takenBackAmount: hasWithdrawals ? takenBackAmount : null,
    takenBack,
    netSavedAmount:
      hasWithdrawals && isOver
        ? receivedAmount - chargesAmount - takenBackAmount
        : null,
    recurringCharges,
    incomes,
  };
}
