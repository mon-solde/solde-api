import { Inject } from '@nestjs/common';
import { CommandBus, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Err, Ok, Result } from 'oxide.ts';
import { randomUUID } from 'crypto';
import { VehicleRepositoryPort } from '@modules/vehicle/database/vehicle.repository.port';
import { VEHICLE_REPOSITORY } from '@modules/vehicle/vehicle.di-tokens';
import {
  ExpenseNotFoundError,
  VehicleAccessDeniedError,
  VehicleNotFoundError,
} from '@modules/vehicle/domain/vehicle.errors';
import { CreateExpenseDebtsCommand } from '@modules/debt/commands/create-expense-debts/create-expense-debts.service';
import { SettleExpenseCommand } from './settle-expense.command';

@CommandHandler(SettleExpenseCommand)
export class SettleExpenseService implements ICommandHandler {
  constructor(
    @Inject(VEHICLE_REPOSITORY)
    private readonly vehicleRepo: VehicleRepositoryPort,
    private readonly commandBus: CommandBus,
  ) {}

  async execute(
    command: SettleExpenseCommand,
  ): Promise<
    Result<
      void,
      VehicleNotFoundError | VehicleAccessDeniedError | ExpenseNotFoundError
    >
  > {
    const found = await this.vehicleRepo.findOneById(command.vehicleId);
    if (found.isNone()) return Err(new VehicleNotFoundError());

    const vehicle = found.unwrap();
    if (!vehicle.isOwner(command.requesterId))
      return Err(new VehicleAccessDeniedError());

    // Wrapped so the payments are never marked paid without their delegation
    // debts, nor the other way round.
    const settled = await this.vehicleRepo.transaction(async () => {
      const payments = await this.vehicleRepo.settleOwnerPayments(
        command.vehicleId,
        command.expenseId,
        vehicle.ownerId,
      );
      if (payments === null) return false;

      // The owner is the payer here, so whoever it's imputed to owes them
      // (see AddExpenseService) — these debts were held back until now.
      const debts = payments.flatMap((p) =>
        p.imputedToId && p.imputedToId !== vehicle.ownerId
          ? [
              {
                debtId: randomUUID(),
                ownerId: vehicle.ownerId,
                contactId: p.imputedToId,
                role: 'LENDER' as const,
                amount: p.amount,
                date: p.date,
              },
            ]
          : [],
      );
      if (debts.length > 0) {
        await this.commandBus.execute(
          new CreateExpenseDebtsCommand({
            expenseId: command.expenseId,
            debts,
          }),
        );
      }
      return true;
    });
    if (!settled) return Err(new ExpenseNotFoundError());

    return Ok(undefined);
  }
}
