export class DeleteReceivedIncomeCommand {
  readonly incomeSourceId: string;
  readonly requesterId: string;
  readonly year: number;
  readonly month: number;

  constructor(props: DeleteReceivedIncomeCommand) {
    Object.assign(this, props);
  }
}
