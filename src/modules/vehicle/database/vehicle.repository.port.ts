import { RepositoryPort } from '@libs/ddd';
import { VehicleEntity } from '../domain/vehicle.entity';

export interface InsertExpenseParams {
  id: string;
  vehicleId: string;
  label: string;
  date: Date;
  payers: Array<{
    payerId: string;
    amount: number;
    source?: 'BANK' | 'CASH';
    isSettled: boolean;
    imputedToId?: string;
  }>;
}

export interface UpdateExpenseParams {
  label: string;
  date: Date;
  payers: Array<{
    payerId: string;
    amount: number;
    source?: 'BANK' | 'CASH';
    isSettled: boolean;
    imputedToId?: string;
  }>;
}

export interface InsertVehicleEventParams {
  id: string;
  vehicleId: string;
  note: string;
}

export interface UpdateVehicleEventParams {
  note: string;
}

export interface InsertTaskParams {
  id: string;
  vehicleId: string;
  label: string;
}

export interface UpdateTaskParams {
  label: string;
}

export interface VehicleRepositoryPort extends RepositoryPort<VehicleEntity> {
  save(entity: VehicleEntity): Promise<void>;
  insertExpense(params: InsertExpenseParams): Promise<void>;
  findExpenseDebts(
    expenseId: string,
  ): Promise<{ debtId: string; hasRepayments: boolean }[]>;
  deleteExpense(vehicleId: string, expenseId: string): Promise<boolean>;
  updateExpense(
    vehicleId: string,
    expenseId: string,
    params: UpdateExpenseParams,
  ): Promise<boolean>;
  // The payments behind every expense on a vehicle — used to work out who
  // invested what when the vehicle is sold.
  findExpensePayments(
    vehicleId: string,
  ): Promise<
    Array<{ payerId: string; imputedToId: string | null; amount: number }>
  >;
  // Marks every payment the owner made on this expense as paid out, and
  // returns them — the caller needs the delegated ones to create their debts
  // now that the money has really left. null when the expense doesn't belong
  // to this vehicle.
  settleOwnerPayments(
    vehicleId: string,
    expenseId: string,
    ownerId: string,
  ): Promise<Array<{
    amount: number;
    imputedToId: string | null;
    date: Date;
  }> | null>;
  // A sale can't be declared while money meant for an expense is still in
  // the owner's pocket — see DeclareSaleService.
  hasUnsettledExpensePayments(vehicleId: string): Promise<boolean>;
  markSaleDeposited(vehicleId: string): Promise<void>;
  insertVehicleEvent(params: InsertVehicleEventParams): Promise<void>;
  updateVehicleEvent(
    vehicleId: string,
    eventId: string,
    data: UpdateVehicleEventParams,
  ): Promise<boolean>;
  deleteVehicleEvent(vehicleId: string, eventId: string): Promise<boolean>;
  insertTask(params: InsertTaskParams): Promise<void>;
  // The methods below return false when the task doesn't belong to this
  // vehicle.
  updateTask(
    vehicleId: string,
    taskId: string,
    data: UpdateTaskParams,
  ): Promise<boolean>;
  deleteTask(vehicleId: string, taskId: string): Promise<boolean>;
  // Ticking an already done task changes nothing: its date and its expense
  // are kept.
  completeTask(
    vehicleId: string,
    taskId: string,
    doneAt: Date,
  ): Promise<boolean>;
  // Also forgets the linked expense, which only exists on a done task.
  reopenTask(vehicleId: string, taskId: string): Promise<boolean>;
  // Only the tasks that belong to this vehicle are returned.
  findTasks(
    vehicleId: string,
    taskIds: string[],
  ): Promise<Array<{ id: string; expenseId: string | null }>>;
  // Ticks the tasks still to do; a done one keeps its date.
  linkTasksToExpense(
    taskIds: string[],
    expenseId: string,
    doneAt: Date,
  ): Promise<void>;
  updateParticipantShares(
    vehicleId: string,
    participants: Array<{ contactId: string; profitShare: number }>,
  ): Promise<void>;
}
