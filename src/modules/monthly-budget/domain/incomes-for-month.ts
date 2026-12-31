import {
  BudgetMonth,
  Version,
  versionForMonth,
} from '@libs/versioning/version-for-month';

export interface VersionedIncomeSource {
  id: string;
  history: (Version & {
    name: string;
    amount: number;
    expectedDay: number | null;
  })[];
  received: (BudgetMonth & { amount: number; receivedAt: Date })[];
}

export interface IncomeForMonth {
  incomeSourceId: string;
  label: string;
  // null = nothing was expected this month (source paused or not started).
  expectedAmount: number | null;
  expectedDay: number | null;
  // null = not received yet.
  receivedAmount: number | null;
  receivedAt: Date | null;
}

export function incomesForMonth(
  sources: readonly VersionedIncomeSource[],
  budgetMonth: BudgetMonth,
): IncomeForMonth[] {
  return sources.flatMap((source) => {
    const version = versionForMonth(source.history, budgetMonth);
    const received = source.received.find(
      (r) => r.year === budgetMonth.year && r.month === budgetMonth.month,
    );
    // Money really received counts even if the source is paused.
    if (!version && !received) return [];

    const latest = source.history.reduce((last, v) =>
      v.createdAt > last.createdAt ? v : last,
    );
    return [
      {
        incomeSourceId: source.id,
        label: (version ?? latest).name,
        expectedAmount: version?.amount ?? null,
        expectedDay: version?.expectedDay ?? null,
        receivedAmount: received?.amount ?? null,
        receivedAt: received?.receivedAt ?? null,
      },
    ];
  });
}
