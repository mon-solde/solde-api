export type SavingsSource = 'BANK' | 'CASH';
export type SavingsMovementKind = 'ADDITION' | 'WITHDRAWAL';

// A transfer is neither: the money only changes place.
export type SavingsHistoryKind = SavingsMovementKind | 'TRANSFER';

// What a withdrawal was for.
export type WithdrawalReason =
  | { type: 'CHARGE'; recurringChargeId: string }
  // The money only moves between the bank and cash savings.
  | { type: 'TRANSFER' };

interface ManualSavingsEventBaseProps {
  userId: string;
  source: SavingsSource;
  amount: number;
  date: Date;
  // WITHDRAWAL: false = taken out of savings but not yet spent, or not yet
  // arrived for a transfer.
  // ADDITION: false = received but not yet deposited into savings.
  isSettled: boolean;
}

// Only a withdrawal can have a reason, and its label is then optional.
export type ManualSavingsEventProps = ManualSavingsEventBaseProps &
  (
    | { kind: SavingsMovementKind; label: string; reason?: undefined }
    | { kind: 'WITHDRAWAL'; label?: string; reason: WithdrawalReason }
  );

// What a history entry is about, as raw data. The API never builds a display
// sentence: the client composes (and translates) it from `type` + params.
export type SavingsEntryDetails =
  | { type: 'MANUAL'; label: string }
  | {
      type: 'CHARGE';
      recurringChargeId: string;
      chargeName: string;
      label?: string;
    }
  | {
      type: 'TRANSFER';
      from: SavingsSource;
      to: SavingsSource;
      label?: string;
    }
  | { type: 'DEBT'; contactName: string }
  | { type: 'REPAYMENT'; contactName: string; vehicleName?: string }
  | { type: 'BUDGET'; year: number; month: number; incomeNames: string[] }
  | { type: 'VEHICLE_EXPENSE'; expenseLabel: string; vehicleName: string }
  | { type: 'VEHICLE_SALE'; vehicleName: string };

// Free text a search term is matched against — only user-entered or
// user-owned names, never fixed wording the client composes itself. Except
// for a transfer, which often has no text of its own: 'transfert' also
// contains the English word.
export function searchableText(details: SavingsEntryDetails): string {
  switch (details.type) {
    case 'MANUAL':
      return details.label;
    case 'CHARGE':
      return [details.chargeName, details.label].filter(Boolean).join(' ');
    case 'TRANSFER':
      return ['transfert', details.label].filter(Boolean).join(' ');
    case 'DEBT':
      return details.contactName;
    case 'REPAYMENT':
      return [details.contactName, details.vehicleName]
        .filter(Boolean)
        .join(' ');
    case 'BUDGET':
      return details.incomeNames.join(' ');
    case 'VEHICLE_EXPENSE':
      return `${details.expenseLabel} ${details.vehicleName}`;
    case 'VEHICLE_SALE':
      return details.vehicleName;
  }
}
