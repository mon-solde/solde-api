import { Command, CommandProps } from '@libs/ddd';

export class DeleteTaskCommand extends Command {
  readonly vehicleId: string;
  readonly taskId: string;
  readonly requesterId: string;

  constructor(props: CommandProps<DeleteTaskCommand>) {
    super(props);
    this.vehicleId = props.vehicleId;
    this.taskId = props.taskId;
    this.requesterId = props.requesterId;
  }
}
