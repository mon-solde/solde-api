import {
  BudgetMonth,
  budgetMonthOf,
  firstMonthOf,
  monthsAfter,
  monthsBetween,
  Version,
} from '@libs/versioning/version-for-month';

interface Versioned {
  history: readonly Version[];
}

// Every month worth showing, oldest first: from the first one that counts to
// the next one, because a salary can arrive before the month it funds.
export function budgetMonths(
  charges: readonly Versioned[],
  incomeSources: readonly (Versioned & { received: readonly BudgetMonth[] })[],
  now: Date,
): BudgetMonth[] {
  const current = budgetMonthOf(now);
  const received = incomeSources.flatMap((source) => source.received);
  const starts = [...charges, ...incomeSources]
    .flatMap((item) => item.history)
    .map(firstMonthOf);

  const offsets = [...starts, ...received].map((m) =>
    monthsBetween(current, m),
  );
  const first = Math.min(0, ...offsets);
  const last = Math.max(1, ...received.map((m) => monthsBetween(current, m)));

  return Array.from({ length: last - first + 1 }, (_, index) =>
    monthsAfter(current, first + index),
  );
}
