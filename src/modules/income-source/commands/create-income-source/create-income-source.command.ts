export class CreateIncomeSourceCommand {
  readonly userId: string;
  readonly name: string;
  readonly amount: number;
  readonly expectedDay?: number;
  readonly appliesToCurrentMonth: boolean;

  constructor(props: CreateIncomeSourceCommand) {
    Object.assign(this, props);
  }
}
