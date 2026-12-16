import { Command, CommandProps } from '@libs/ddd';

export class DepositRepaymentCommand extends Command {
  readonly debtId: string;
  readonly repaymentId: string;
  readonly requesterId: string;

  constructor(props: CommandProps<DepositRepaymentCommand>) {
    super(props);
    this.debtId = props.debtId;
    this.repaymentId = props.repaymentId;
    this.requesterId = props.requesterId;
  }
}
