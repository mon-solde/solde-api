import { CommandBus } from '@nestjs/cqrs';
import { Some } from 'oxide.ts';
import { RequestContextService } from '@libs/application/context/AppRequestContext';
import { VehicleRepositoryPort } from '@modules/vehicle/database/vehicle.repository.port';
import {
  VehicleTaskAlreadyLinkedError,
  VehicleTaskNotFoundError,
} from '@modules/vehicle/domain/vehicle.errors';
import { AddExpenseCommand } from './add-expense.command';
import { AddExpenseService } from './add-expense.service';

// The owner's Audi A5, with the given tasks already on it.
function audiWith(tasks: { id: string; expenseId: string | null }[]) {
  const repo = {
    findOneById: jest.fn().mockResolvedValue(
      Some({
        ownerId: 'owner',
        isOwner: (id: string) => id === 'owner',
        isActive: true,
      }),
    ),
    findTasks: jest.fn((_vehicleId: string, ids: string[]) =>
      Promise.resolve(tasks.filter((t) => ids.includes(t.id))),
    ),
    insertExpense: jest.fn(),
    linkTasksToExpense: jest.fn(),
    transaction: <T>(handler: () => Promise<T>) => handler(),
  };
  const service = new AddExpenseService(
    repo as unknown as VehicleRepositoryPort,
    {} as CommandBus,
  );
  return { repo, service };
}

function garageInvoice(taskIds?: string[]) {
  return new AddExpenseCommand({
    vehicleId: 'audi',
    requesterId: 'owner',
    label: 'Garage',
    date: new Date('2026-12-27'),
    payers: [
      { payerId: 'owner', amount: 8000, source: 'CASH', isSettled: true },
    ],
    taskIds,
  });
}

describe('AddExpenseService and vehicle tasks', () => {
  // Commands read the id of the current HTTP request, which a unit test
  // doesn't have.
  beforeAll(() => {
    jest
      .spyOn(RequestContextService, 'getContext')
      .mockReturnValue({ requestId: 'test' } as never);
  });

  it('accepts an expense that answers no task', async () => {
    const { repo, service } = audiWith([]);

    const result = await service.execute(garageInvoice());

    expect(result.isOk()).toBe(true);
    expect(repo.linkTasksToExpense).not.toHaveBeenCalled();
  });

  it('links every task one invoice paid for, once each', async () => {
    const { repo, service } = audiWith([
      { id: 'blinker', expenseId: null },
      { id: 'radar', expenseId: null },
    ]);

    const result = await service.execute(
      garageInvoice(['blinker', 'radar', 'blinker']),
    );

    expect(repo.linkTasksToExpense).toHaveBeenCalledWith(
      ['blinker', 'radar'],
      result.unwrap(),
      expect.any(Date),
    );
  });

  it('records nothing when a task is not on this vehicle', async () => {
    const { repo, service } = audiWith([{ id: 'blinker', expenseId: null }]);

    const result = await service.execute(
      garageInvoice(['blinker', 'clio-brakes']),
    );

    expect(result.unwrapErr()).toBeInstanceOf(VehicleTaskNotFoundError);
    expect(repo.insertExpense).not.toHaveBeenCalled();
  });

  it('records nothing when a task is already linked to an expense', async () => {
    const { repo, service } = audiWith([
      { id: 'blinker', expenseId: 'earlier' },
    ]);

    const result = await service.execute(garageInvoice(['blinker']));

    expect(result.unwrapErr()).toBeInstanceOf(VehicleTaskAlreadyLinkedError);
    expect(repo.insertExpense).not.toHaveBeenCalled();
  });
});
