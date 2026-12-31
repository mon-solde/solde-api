export interface IncomeSourceProps {
  userId: string;
  name: string;
  amount: number;
  expectedDay?: number;
  isActive: boolean;
  // false = the current version only counts from the month after its creation.
  appliesToCreationMonth: boolean;
  // The IncomeSourceHistory row these values were read from.
  currentVersionId: string;
}

export interface CreateIncomeSourceProps {
  userId: string;
  name: string;
  amount: number;
  expectedDay?: number;
  appliesToCurrentMonth: boolean;
}

export interface UpdateIncomeSourceProps {
  name: string;
  amount: number;
  expectedDay?: number;
}

// Money really received for a month. year/month = the budget it funds, which
// can differ from receivedAt: a salary received on August 29th can fund
// September.
export interface ReceivedIncomeProps {
  year: number;
  month: number;
  amount: number;
  receivedAt: Date;
}
