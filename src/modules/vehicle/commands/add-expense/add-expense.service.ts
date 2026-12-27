import { Inject } from '@nestjs/common';
import { CommandBus, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Err, Ok, Result } from 'oxide.ts';
import { randomUUID } from 'crypto';
import { VehicleRepositoryPort } from '@modules/vehicle/database/vehicle.repository.port';
import { VEHICLE_REPOSITORY } from '@modules/vehicle/vehicle.di-tokens';
import {
  ExpenseImputationRequiresOwnerError,
  ExpenseSourceRequiredForOwnerError,
  VehicleAccessDeniedError,
  VehicleAlreadySoldError,
  VehicleNotFoundError,
  VehicleTaskAlreadyLinkedError,
  VehicleTaskNotFoundError,
} from '@modules/vehicle/domain/vehicle.errors';
import { CreateExpenseDebtsCommand } from '@modules/debt/commands/create-expense-debts/create-expense-debts.service';
import { AddExpenseCommand } from './add-expense.command';

@CommandHandler(AddExpenseCommand)
export class AddExpenseService implements ICommandHandler {
  constructor(
    @Inject(VEHICLE_REPOSITORY)
    private readonly vehicleRepo: VehicleRepositoryPort,
    private readonly commandBus: CommandBus,
  ) {}

  async execute(
    command: AddExpenseCommand,
  ): Promise<
    Result<
      string,
      | VehicleNotFoundError
      | VehicleAccessDeniedError
      | VehicleAlreadySoldError
      | ExpenseImputationRequiresOwnerError
      | ExpenseSourceRequiredForOwnerError
      | VehicleTaskNotFoundError
      | VehicleTaskAlreadyLinkedError
    >
  > {
    const found = await this.vehicleRepo.findOneById(command.vehicleId);
    if (found.isNone()) return Err(new VehicleNotFoundError());

    const vehicle = found.unwrap();
    if (!vehicle.isOwner(command.requesterId))
      return Err(new VehicleAccessDeniedError());
    if (!vehicle.isActive) return Err(new VehicleAlreadySoldError());

    const ownerPayerMissingSource = command.payers.find(
      (p) => p.payerId === vehicle.ownerId && !p.source,
    );
    if (ownerPayerMissingSource) {
      return Err(new ExpenseSourceRequiredForOwnerError());
    }

    const delegatedPayers = command.payers.filter(
      (p) => p.imputedToId && p.imputedToId !== p.payerId,
    );

    // A Debt always has the vehicle owner (Account) on one side and a
    // contact on the other — a debt between two contacts can't be stored.
    const invalidImputation = delegatedPayers.find(
      (p) => p.payerId !== vehicle.ownerId && p.imputedToId !== vehicle.ownerId,
    );
    if (invalidImputation) {
      return Err(new ExpenseImputationRequiresOwnerError());
    }

    const taskIds = [...new Set(command.taskIds ?? [])];
    if (taskIds.length > 0) {
      // The database can't tell that a task and an expense belong to the
      // same vehicle, so it is checked here.
      const tasks = await this.vehicleRepo.findTasks(
        command.vehicleId,
        taskIds,
      );
      if (tasks.length !== taskIds.length)
        return Err(new VehicleTaskNotFoundError());
      if (tasks.some((t) => t.expenseId))
        return Err(new VehicleTaskAlreadyLinkedError());
    }

    const expenseId = randomUUID();

    // Source only means anything for the owner's own payment — a contact's
    // money never touches the owner's tracked bank/cash balances.
    const payers = command.payers.map((p) => ({
      ...p,
      source: p.payerId === vehicle.ownerId ? p.source : undefined,
      // Same reasoning for the settled flag: a contact's payment can't be
      // "still in the owner's pocket".
      isSettled: p.payerId === vehicle.ownerId ? p.isSettled : true,
    }));

    // The debt behind a delegated payment only exists once the money has
    // really left — an owner's unsettled payment gets its debt later, when
    // it's settled (see SettleExpenseService).
    const debtPayers = payers.filter(
      (p) => p.imputedToId && p.imputedToId !== p.payerId && p.isSettled,
    );

    // Wrapped so a failure creating the delegation debts rolls back the
    // expense too — the two must never exist independently of each other.
    await this.vehicleRepo.transaction(async () => {
      await this.vehicleRepo.insertExpense({
        id: expenseId,
        vehicleId: command.vehicleId,
        label: command.label,
        date: command.date,
        payers,
      });

      if (taskIds.length > 0) {
        await this.vehicleRepo.linkTasksToExpense(
          taskIds,
          expenseId,
          new Date(),
        );
      }

      if (debtPayers.length > 0) {
        await this.commandBus.execute(
          new CreateExpenseDebtsCommand({
            expenseId,
            debts: debtPayers.map((p) => {
              // Payer is owed (lender), the person it's imputed to owes
              // (borrower) — whichever of the two is the owner decides the
              // role.
              const ownerIsPayer = p.payerId === vehicle.ownerId;
              return {
                debtId: randomUUID(),
                ownerId: vehicle.ownerId,
                contactId: ownerIsPayer ? p.imputedToId! : p.payerId,
                role: ownerIsPayer ? 'LENDER' : 'BORROWER',
                amount: p.amount,
                date: command.date,
              };
            }),
          }),
        );
      }
    });

    return Ok(expenseId);
  }
}
