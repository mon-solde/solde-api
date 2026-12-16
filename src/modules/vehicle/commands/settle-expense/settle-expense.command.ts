import { Command, CommandProps } from '@libs/ddd';

export class SettleExpenseCommand extends Command {
  readonly vehicleId: string;
  readonly expenseId: string;
  readonly requesterId: string;

  constructor(props: CommandProps<SettleExpenseCommand>) {
    super(props);
    this.vehicleId = props.vehicleId;
    this.expenseId = props.expenseId;
    this.requesterId = props.requesterId;
  }
}
