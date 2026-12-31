export type RecurringChargeType = 'AUTOMATIC' | 'MANUAL';

// Monthly amounts, in cents.
export interface RecurringChargeTotals {
  automatic: number;
  manual: number;
  total: number;
}

export interface RecurringChargeProps {
  userId: string;
  name: string;
  amount: number;
  type: RecurringChargeType;
  dueDay?: number;
  isActive: boolean;
  // false = the current version only counts from the month after its creation.
  appliesToCreationMonth: boolean;
  // The RecurringChargeHistory row these values were read from — needed by
  // init-month to freeze a month's line to this exact version.
  currentVersionId: string;
}

export interface CreateRecurringChargeProps {
  userId: string;
  name: string;
  amount: number;
  type: RecurringChargeType;
  dueDay?: number;
  appliesToCurrentMonth: boolean;
}

export interface UpdateRecurringChargeProps {
  name: string;
  amount: number;
  type: RecurringChargeType;
  dueDay?: number;
}
