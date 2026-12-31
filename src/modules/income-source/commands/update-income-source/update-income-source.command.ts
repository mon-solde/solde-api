export class UpdateIncomeSourceCommand {
  readonly incomeSourceId: string;
  readonly requesterId: string;
  readonly name: string;
  readonly amount: number;
  readonly expectedDay?: number;

  constructor(props: UpdateIncomeSourceCommand) {
    Object.assign(this, props);
  }
}
