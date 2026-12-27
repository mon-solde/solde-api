import { Command, CommandProps } from '@libs/ddd';

export interface ExpensePayerProps {
  payerId: string;
  amount: number;
  // Only meaningful when payerId is the vehicle owner — see add-expense.service.ts.
  source?: 'BANK' | 'CASH';
  // Only meaningful when payerId is the vehicle owner — false = money
  // withdrawn from savings but not yet paid out. See add-expense.service.ts.
  isSettled: boolean;
  imputedToId?: string;
}

export class AddExpenseCommand extends Command {
  readonly vehicleId: string;
  readonly requesterId: string;
  readonly label: string;
  readonly date: Date;
  readonly payers: ExpensePayerProps[];
  readonly taskIds?: string[];

  constructor(props: CommandProps<AddExpenseCommand>) {
    super(props);
    this.vehicleId = props.vehicleId;
    this.requesterId = props.requesterId;
    this.label = props.label;
    this.date = props.date;
    this.payers = props.payers;
    this.taskIds = props.taskIds;
  }
}
