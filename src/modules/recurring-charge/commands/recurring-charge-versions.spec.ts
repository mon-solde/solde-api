import { None, Some } from 'oxide.ts';
import { RequestContextService } from '@libs/application/context/AppRequestContext';
import { RecurringChargeRepositoryPort } from '../database/recurring-charge.repository.port';
import { RecurringChargeEntity } from '../domain/recurring-charge.entity';
import {
  RecurringChargeAccessDeniedError,
  RecurringChargeNotFoundError,
} from '../domain/recurring-charge.errors';
import {
  ActivateRecurringChargeCommand,
  ActivateRecurringChargeService,
} from './activate-recurring-charge/activate-recurring-charge.service';
import { CreateRecurringChargeCommand } from './create-recurring-charge/create-recurring-charge.command';
import { CreateRecurringChargeService } from './create-recurring-charge/create-recurring-charge.service';
import {
  DeactivateRecurringChargeCommand,
  DeactivateRecurringChargeService,
} from './deactivate-recurring-charge/deactivate-recurring-charge.service';
import {
  DeleteRecurringChargeCommand,
  DeleteRecurringChargeService,
} from './delete-recurring-charge/delete-recurring-charge.service';
import { UpdateRecurringChargeCommand } from './update-recurring-charge/update-recurring-charge.command';
import { UpdateRecurringChargeService } from './update-recurring-charge/update-recurring-charge.service';

function activeCharge() {
  return RecurringChargeEntity.create({
    userId: 'owner',
    name: 'Netflix',
    amount: 3000,
    type: 'AUTOMATIC',
    dueDay: 15,
    appliesToCurrentMonth: true,
  });
}

function pausedCharge() {
  const charge = activeCharge();
  charge.deactivate(false);
  return charge;
}

// Records what would be written, no database.
function repositoryWith(charge?: RecurringChargeEntity) {
  const inserted: any[] = [];
  const versions: any[] = [];
  const deleted: string[] = [];
  const repo = {
    findOneById: async () => (charge ? Some(charge) : None),
    transaction: (handler: () => Promise<unknown>) => handler(),
    insert: async (entity: RecurringChargeEntity) =>
      inserted.push(entity.getProps()),
    createNewVersion: async (entity: RecurringChargeEntity) =>
      versions.push(entity.getProps()),
    delete: async (entity: RecurringChargeEntity) => deleted.push(entity.id),
  } as unknown as RecurringChargeRepositoryPort;
  return { repo, inserted, versions, deleted };
}

const chargeId = 'charge';
const edit = {
  chargeId,
  name: 'Netflix',
  amount: 3500,
  type: 'MANUAL' as const,
};

const actions = {
  update: (repo: RecurringChargeRepositoryPort, requesterId: string) =>
    new UpdateRecurringChargeService(repo).execute(
      new UpdateRecurringChargeCommand({ ...edit, requesterId }),
    ),
  deactivate: (repo: RecurringChargeRepositoryPort, requesterId: string) =>
    new DeactivateRecurringChargeService(repo).execute(
      new DeactivateRecurringChargeCommand({
        chargeId,
        requesterId,
        appliesToCurrentMonth: false,
      }),
    ),
  activate: (repo: RecurringChargeRepositoryPort, requesterId: string) =>
    new ActivateRecurringChargeService(repo).execute(
      new ActivateRecurringChargeCommand({
        chargeId,
        requesterId,
        appliesToCurrentMonth: true,
      }),
    ),
  delete: (repo: RecurringChargeRepositoryPort, requesterId: string) =>
    new DeleteRecurringChargeService(repo).execute(
      new DeleteRecurringChargeCommand({ chargeId, requesterId }),
    ),
};

describe('Recurring charge commands', () => {
  // Errors read the id of the current HTTP request, which a unit test
  // doesn't have.
  beforeAll(() => {
    jest
      .spyOn(RequestContextService, 'getContext')
      .mockReturnValue({ requestId: 'test' } as never);
  });

  it.each([true, false])(
    'creates the charge with the box as given (%s)',
    async (appliesToCurrentMonth) => {
      // Arrange
      const { repo, inserted } = repositoryWith();

      // Act
      await new CreateRecurringChargeService(repo).execute(
        new CreateRecurringChargeCommand({
          userId: 'owner',
          name: 'Netflix',
          amount: 3000,
          type: 'MANUAL',
          appliesToCurrentMonth,
        }),
      );

      // Assert
      expect(inserted).toHaveLength(1);
      expect(inserted[0].appliesToCreationMonth).toBe(appliesToCurrentMonth);
    },
  );

  it('adds one version with the new values when edited', async () => {
    // Arrange
    const { repo, versions } = repositoryWith(activeCharge());

    // Act
    const result = await actions.update(repo, 'owner');

    // Assert
    expect(result.isOk()).toBe(true);
    expect(versions).toHaveLength(1);
    expect(versions[0]).toMatchObject({ amount: 3500, isActive: true });
  });

  it('adds one paused version when deactivated', async () => {
    // Arrange
    const { repo, versions } = repositoryWith(activeCharge());

    // Act
    await actions.deactivate(repo, 'owner');

    // Assert
    expect(versions).toHaveLength(1);
    expect(versions[0]).toMatchObject({
      isActive: false,
      appliesToCreationMonth: false,
    });
  });

  it('adds one active version when activated', async () => {
    // Arrange
    const { repo, versions } = repositoryWith(pausedCharge());

    // Act
    await actions.activate(repo, 'owner');

    // Assert
    expect(versions).toHaveLength(1);
    expect(versions[0]).toMatchObject({
      isActive: true,
      appliesToCreationMonth: true,
    });
  });

  it.each([
    ['deactivating a paused charge', pausedCharge, actions.deactivate],
    ['activating an active charge', activeCharge, actions.activate],
  ])('adds nothing when %s', async (_case, charge, action) => {
    // Arrange
    const { repo, versions } = repositoryWith(charge());

    // Act
    const result = await action(repo, 'owner');

    // Assert
    expect(result.isOk()).toBe(true);
    expect(versions).toHaveLength(0);
  });

  it('stops the next months, not the current one, when deleted', async () => {
    // Arrange
    const charge = activeCharge();
    const { repo, versions, deleted } = repositoryWith(charge);

    // Act
    await actions.delete(repo, 'owner');

    // Assert
    expect(versions).toHaveLength(1);
    expect(versions[0]).toMatchObject({
      isActive: false,
      appliesToCreationMonth: false,
    });
    expect(deleted).toEqual([charge.id]);
  });

  it('deletes an already paused charge without a useless version', async () => {
    // Arrange
    const charge = pausedCharge();
    const { repo, versions, deleted } = repositoryWith(charge);

    // Act
    await actions.delete(repo, 'owner');

    // Assert
    expect(versions).toHaveLength(0);
    expect(deleted).toEqual([charge.id]);
  });

  it.each(Object.entries(actions))(
    'refuses to %s the charge of someone else',
    async (_name, action) => {
      // Arrange
      const { repo, versions, deleted } = repositoryWith(activeCharge());

      // Act
      const result = await action(repo, 'someone-else');

      // Assert
      expect(result.unwrapErr()).toBeInstanceOf(
        RecurringChargeAccessDeniedError,
      );
      expect(versions).toHaveLength(0);
      expect(deleted).toHaveLength(0);
    },
  );

  it.each(Object.entries(actions))(
    'refuses to %s an unknown charge',
    async (_name, action) => {
      // Arrange
      const { repo } = repositoryWith();

      // Act
      const result = await action(repo, 'owner');

      // Assert
      expect(result.unwrapErr()).toBeInstanceOf(RecurringChargeNotFoundError);
    },
  );
});
