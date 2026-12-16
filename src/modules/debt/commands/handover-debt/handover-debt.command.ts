import { Command, CommandProps } from '@libs/ddd';

export class HandoverDebtCommand extends Command {
  readonly debtId: string;
  readonly requesterId: string;

  constructor(props: CommandProps<HandoverDebtCommand>) {
    super(props);
    this.debtId = props.debtId;
    this.requesterId = props.requesterId;
  }
}
