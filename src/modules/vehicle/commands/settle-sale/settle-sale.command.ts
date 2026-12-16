import { Command, CommandProps } from '@libs/ddd';

export class SettleSaleCommand extends Command {
  readonly vehicleId: string;
  readonly requesterId: string;

  constructor(props: CommandProps<SettleSaleCommand>) {
    super(props);
    this.vehicleId = props.vehicleId;
    this.requesterId = props.requesterId;
  }
}
