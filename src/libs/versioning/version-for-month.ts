export interface Version {
  createdAt: Date;
  isActive: boolean;
  // The "apply to current month" box: true = counts from the month it was
  // created, false = from the next one.
  appliesToCreationMonth: boolean;
}

export interface BudgetMonth {
  year: number;
  // 1-12
  month: number;
}

// Dates are stored in UTC, but a month starts at midnight for the user: an
// edit made on September 1st at 00:30 in Paris is still August 31st in UTC.
const parisMonthFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Europe/Paris',
  year: 'numeric',
  month: 'numeric',
});

export function budgetMonthOf(date: Date): BudgetMonth {
  const parts = parisMonthFormat.formatToParts(date);
  const valueOf = (type: 'year' | 'month') =>
    Number(parts.find((part) => part.type === type)?.value);
  return { year: valueOf('year'), month: valueOf('month') };
}

export function monthsBetween(from: BudgetMonth, to: BudgetMonth): number {
  return (to.year - from.year) * 12 + (to.month - from.month);
}

export function monthsAfter(from: BudgetMonth, count: number): BudgetMonth {
  const index = from.year * 12 + from.month - 1 + count;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function firstMonthOf(version: Version): BudgetMonth {
  return monthsAfter(
    budgetMonthOf(version.createdAt),
    version.appliesToCreationMonth ? 0 : 1,
  );
}

function countsFor(version: Version, budgetMonth: BudgetMonth): boolean {
  return monthsBetween(firstMonthOf(version), budgetMonth) >= 0;
}

// A month is never stored: it uses the most recent version that already
// counts for it, or nothing if that version is paused.
export function versionForMonth<T extends Version>(
  versions: readonly T[],
  budgetMonth: BudgetMonth,
): T | undefined {
  const latest = versions
    .filter((version) => countsFor(version, budgetMonth))
    .reduce<T | undefined>(
      (last, version) =>
        !last || version.createdAt > last.createdAt ? version : last,
      undefined,
    );
  return latest?.isActive ? latest : undefined;
}
