import {
  BudgetMonth,
  Version,
  versionForMonth,
} from '@libs/versioning/version-for-month';

export interface VersionedCharge {
  id: string;
  history: (Version & {
    id: string;
    name: string;
    amount: number;
    type: 'AUTOMATIC' | 'MANUAL';
    dueDay: number | null;
  })[];
}

export interface ChargeForMonth {
  id: string;
  recurringChargeId: string;
  label: string;
  amount: number;
  type: 'AUTOMATIC' | 'MANUAL';
  dueDay: number | null;
}

export function chargesForMonth(
  charges: readonly VersionedCharge[],
  budgetMonth: BudgetMonth,
): ChargeForMonth[] {
  return charges.flatMap((charge) => {
    const version = versionForMonth(charge.history, budgetMonth);
    if (!version) return [];
    return [
      {
        id: version.id,
        recurringChargeId: charge.id,
        label: version.name,
        amount: version.amount,
        type: version.type,
        dueDay: version.dueDay,
      },
    ];
  });
}
