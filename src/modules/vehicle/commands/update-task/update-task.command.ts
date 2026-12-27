import { Command, CommandProps } from '@libs/ddd';

export class UpdateTaskCommand extends Command {
  readonly vehicleId: string;
  readonly taskId: string;
  readonly requesterId: string;
  readonly label: string;

  constructor(props: CommandProps<UpdateTaskCommand>) {
    super(props);
    this.vehicleId = props.vehicleId;
    this.taskId = props.taskId;
    this.requesterId = props.requesterId;
    this.label = props.label;
  }
}
