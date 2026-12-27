import { Command, CommandProps } from '@libs/ddd';

export class AddTaskCommand extends Command {
  readonly vehicleId: string;
  readonly requesterId: string;
  readonly label: string;

  constructor(props: CommandProps<AddTaskCommand>) {
    super(props);
    this.vehicleId = props.vehicleId;
    this.requesterId = props.requesterId;
    this.label = props.label;
  }
}
