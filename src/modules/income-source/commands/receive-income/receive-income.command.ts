export class ReceiveIncomeCommand {
  readonly incomeSourceId: string;
  readonly requesterId: string;
  readonly year: number;
  readonly month: number;
  readonly amount: number;
  readonly receivedAt: Date;

  constructor(props: ReceiveIncomeCommand) {
    Object.assign(this, props);
  }
}
