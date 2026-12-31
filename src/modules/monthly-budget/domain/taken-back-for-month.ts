import {
  BudgetMonth,
  budgetMonthOf,
  monthsBetween,
} from '@libs/versioning/version-for-month';
import { SavingsHistoryItem } from '@modules/savings/savings-engine.service';

export interface TakenBack {
  // null = taken out of savings without saying what for.
  recurringChargeId: string | null;
  label: string | null;
  amount: number;
}

// What was taken back from savings during a month, by reason, biggest first.
// Transfers, loans and cars are left out: that money isn't spent on the month.
export function takenBackForMonth(
  history: readonly SavingsHistoryItem[],
  budgetMonth: BudgetMonth,
): TakenBack[] {
  const byReason = new Map<string | null, TakenBack>();

  for (const { kind, details, amount, date } of history) {
    if (kind !== 'WITHDRAWAL') continue;
    if (details.type !== 'CHARGE' && details.type !== 'MANUAL') continue;
    if (monthsBetween(budgetMonthOf(date), budgetMonth) !== 0) continue;

    const reason =
      details.type === 'CHARGE'
        ? { id: details.recurringChargeId, label: details.chargeName }
        : { id: null, label: null };
    byReason.set(reason.id, {
      recurringChargeId: reason.id,
      label: reason.label,
      amount: (byReason.get(reason.id)?.amount ?? 0) + amount,
    });
  }

  return [...byReason.values()].sort((a, b) => b.amount - a.amount);
}
