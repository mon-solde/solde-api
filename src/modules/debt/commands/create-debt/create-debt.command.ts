export class CreateDebtCommand {
  readonly lenderId: string;
  readonly borrowerId: string;
  readonly amount: number;
  readonly date: Date;
  readonly role: 'LENT' | 'BORROWED';
  readonly description?: string;
  readonly bankAmount?: number;
  readonly cashAmount?: number;
  // Only meaningful for a LENT debt — always true for a borrowed one, whose
  // money arrives rather than leaving savings.
  readonly isSettled: boolean;

  constructor(props: CreateDebtCommand) {
    Object.assign(this, props);
  }
}
