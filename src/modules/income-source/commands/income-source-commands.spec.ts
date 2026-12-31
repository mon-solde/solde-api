import { None, Some } from 'oxide.ts';
import { RequestContextService } from '@libs/application/context/AppRequestContext';
import { IncomeSourceRepositoryPort } from '../database/income-source.repository.port';
import { IncomeSourceEntity } from '../domain/income-source.entity';
import {
  IncomeSourceAccessDeniedError,
  IncomeSourceNotFoundError,
  ReceivedIncomeNotFoundError,
} from '../domain/income-source.errors';
import {
  ActivateIncomeSourceCommand,
  ActivateIncomeSourceService,
} from './activate-income-source/activate-income-source.service';
import { CreateIncomeSourceCommand } from './create-income-source/create-income-source.command';
import { CreateIncomeSourceService } from './create-income-source/create-income-source.service';
import {
  DeactivateIncomeSourceCommand,
  DeactivateIncomeSourceService,
} from './deactivate-income-source/deactivate-income-source.service';
import {
  DeleteIncomeSourceCommand,
  DeleteIncomeSourceService,
} from './delete-income-source/delete-income-source.service';
import { DeleteReceivedIncomeCommand } from './delete-received-income/delete-received-income.command';
import { DeleteReceivedIncomeService } from './delete-received-income/delete-received-income.service';
import { ReceiveIncomeCommand } from './receive-income/receive-income.command';
import { ReceiveIncomeService } from './receive-income/receive-income.service';
import { UpdateIncomeSourceCommand } from './update-income-source/update-income-source.command';
import { UpdateIncomeSourceService } from './update-income-source/update-income-source.service';

function activeSource() {
  return IncomeSourceEntity.create({
    userId: 'owner',
    name: 'Salary',
    amount: 3000,
    expectedDay: 15,
    appliesToCurrentMonth: true,
  });
}

function pausedSource() {
  const source = activeSource();
  source.deactivate(false);
  return source;
}

// Records what would be written, no database.
function repositoryWith(source?: IncomeSourceEntity) {
  const inserted: any[] = [];
  const versions: any[] = [];
  const deleted: string[] = [];
  const received = new Map<string, any>();
  const repo = {
    findOneById: async () => (source ? Some(source) : None),
    transaction: (handler: () => Promise<unknown>) => handler(),
    insert: async (entity: IncomeSourceEntity) =>
      inserted.push(entity.getProps()),
    createNewVersion: async (entity: IncomeSourceEntity) =>
      versions.push(entity.getProps()),
    delete: async (entity: IncomeSourceEntity) => deleted.push(entity.id),
    saveReceivedIncome: async (_id: string, income: any) =>
      received.set(`${income.year}-${income.month}`, income),
    deleteReceivedIncome: async (_id: string, year: number, month: number) =>
      received.delete(`${year}-${month}`),
  } as unknown as IncomeSourceRepositoryPort;
  return { repo, inserted, versions, deleted, received };
}

const incomeSourceId = 'source';
const edit = {
  incomeSourceId,
  name: 'Salary',
  amount: 3500,
};

// Received at the end of August, it funds September.
const septemberSalary = {
  incomeSourceId,
  year: 2026,
  month: 9,
  amount: 162000,
  receivedAt: new Date('2026-08-29'),
};

const actions = {
  update: (repo: IncomeSourceRepositoryPort, requesterId: string) =>
    new UpdateIncomeSourceService(repo).execute(
      new UpdateIncomeSourceCommand({ ...edit, requesterId }),
    ),
  deactivate: (repo: IncomeSourceRepositoryPort, requesterId: string) =>
    new DeactivateIncomeSourceService(repo).execute(
      new DeactivateIncomeSourceCommand({
        incomeSourceId,
        requesterId,
        appliesToCurrentMonth: false,
      }),
    ),
  activate: (repo: IncomeSourceRepositoryPort, requesterId: string) =>
    new ActivateIncomeSourceService(repo).execute(
      new ActivateIncomeSourceCommand({
        incomeSourceId,
        requesterId,
        appliesToCurrentMonth: true,
      }),
    ),
  delete: (repo: IncomeSourceRepositoryPort, requesterId: string) =>
    new DeleteIncomeSourceService(repo).execute(
      new DeleteIncomeSourceCommand({ incomeSourceId, requesterId }),
    ),
  'receive money from': (
    repo: IncomeSourceRepositoryPort,
    requesterId: string,
  ) =>
    new ReceiveIncomeService(repo).execute(
      new ReceiveIncomeCommand({ ...septemberSalary, requesterId }),
    ),
  'cancel money received from': (
    repo: IncomeSourceRepositoryPort,
    requesterId: string,
  ) =>
    new DeleteReceivedIncomeService(repo).execute(
      new DeleteReceivedIncomeCommand({
        incomeSourceId,
        requesterId,
        year: 2026,
        month: 9,
      }),
    ),
};

describe('Income source commands', () => {
  // Errors read the id of the current HTTP request, which a unit test
  // doesn't have.
  beforeAll(() => {
    jest
      .spyOn(RequestContextService, 'getContext')
      .mockReturnValue({ requestId: 'test' } as never);
  });

  it.each([true, false])(
    'creates the source with the box as given (%s)',
    async (appliesToCurrentMonth) => {
      // Arrange
      const { repo, inserted } = repositoryWith();

      // Act
      await new CreateIncomeSourceService(repo).execute(
        new CreateIncomeSourceCommand({
          userId: 'owner',
          name: 'Salary',
          amount: 3000,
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
    const { repo, versions } = repositoryWith(activeSource());

    // Act
    const result = await actions.update(repo, 'owner');

    // Assert
    expect(result.isOk()).toBe(true);
    expect(versions).toHaveLength(1);
    expect(versions[0]).toMatchObject({ amount: 3500, isActive: true });
  });

  it('adds one paused version when deactivated', async () => {
    // Arrange
    const { repo, versions } = repositoryWith(activeSource());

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
    const { repo, versions } = repositoryWith(pausedSource());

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
    ['deactivating a paused source', pausedSource, actions.deactivate],
    ['activating an active source', activeSource, actions.activate],
  ])('adds nothing when %s', async (_case, source, action) => {
    // Arrange
    const { repo, versions } = repositoryWith(source());

    // Act
    const result = await action(repo, 'owner');

    // Assert
    expect(result.isOk()).toBe(true);
    expect(versions).toHaveLength(0);
  });

  it('stops the next months, not the current one, when deleted', async () => {
    // Arrange
    const source = activeSource();
    const { repo, versions, deleted } = repositoryWith(source);

    // Act
    await actions.delete(repo, 'owner');

    // Assert
    expect(versions).toHaveLength(1);
    expect(versions[0]).toMatchObject({
      isActive: false,
      appliesToCreationMonth: false,
    });
    expect(deleted).toEqual([source.id]);
  });

  it('deletes an already paused source without a useless version', async () => {
    // Arrange
    const source = pausedSource();
    const { repo, versions, deleted } = repositoryWith(source);

    // Act
    await actions.delete(repo, 'owner');

    // Assert
    expect(versions).toHaveLength(0);
    expect(deleted).toEqual([source.id]);
  });

  it('records the real amount for the month it funds, with no new version', async () => {
    // Arrange
    const { repo, versions, received } = repositoryWith(activeSource());

    // Act
    const result = await actions['receive money from'](repo, 'owner');

    // Assert
    expect(result.isOk()).toBe(true);
    expect([...received]).toEqual([
      [
        '2026-9',
        {
          year: 2026,
          month: 9,
          amount: 162000,
          receivedAt: new Date('2026-08-29'),
        },
      ],
    ]);
    expect(versions).toHaveLength(0);
  });

  it('accepts money from a paused source', async () => {
    // Arrange
    const { repo, received } = repositoryWith(pausedSource());

    // Act
    await actions['receive money from'](repo, 'owner');

    // Assert
    expect(received.size).toBe(1);
  });

  it('cancels a confirmation made by mistake', async () => {
    // Arrange
    const { repo, received } = repositoryWith(activeSource());
    await actions['receive money from'](repo, 'owner');

    // Act
    const result = await actions['cancel money received from'](repo, 'owner');

    // Assert
    expect(result.isOk()).toBe(true);
    expect(received.size).toBe(0);
  });

  it('reports when there is no confirmation to cancel', async () => {
    // Arrange
    const { repo } = repositoryWith(activeSource());

    // Act
    const result = await actions['cancel money received from'](repo, 'owner');

    // Assert
    expect(result.unwrapErr()).toBeInstanceOf(ReceivedIncomeNotFoundError);
  });

  it.each(Object.entries(actions))(
    'refuses to %s a source of someone else',
    async (_name, action) => {
      // Arrange
      const { repo, versions, deleted, received } = repositoryWith(
        activeSource(),
      );

      // Act
      const result = await action(repo, 'someone-else');

      // Assert
      expect(result.unwrapErr()).toBeInstanceOf(IncomeSourceAccessDeniedError);
      expect(versions).toHaveLength(0);
      expect(deleted).toHaveLength(0);
      expect(received.size).toBe(0);
    },
  );

  it.each(Object.entries(actions))(
    'refuses to %s an unknown source',
    async (_name, action) => {
      // Arrange
      const { repo } = repositoryWith();

      // Act
      const result = await action(repo, 'owner');

      // Assert
      expect(result.unwrapErr()).toBeInstanceOf(IncomeSourceNotFoundError);
    },
  );
});
