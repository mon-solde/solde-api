import { EventEmitter2 } from '@nestjs/event-emitter';
import { RequestContextService } from '@libs/application/context/AppRequestContext';
import { PrismaService } from '@libs/db/prisma.service';
import { ManualSavingsEventEntity } from '../domain/savings-event.entity';
import { ManualSavingsEventProps } from '../domain/savings-event.types';
import { ManualSavingsEventMapper } from '../savings-event.mapper';
import { ManualSavingsEventRepository } from './savings-event.repository';

const common = {
  userId: 'owner',
  source: 'CASH' as const,
  amount: 3000,
  date: new Date('2026-12-28'),
  isSettled: false,
};

// One movement of each kind, with the row expected in its own table.
const movements: [string, ManualSavingsEventProps, Record<string, unknown>][] =
  [
    [
      'manualSavingsEvent',
      { ...common, kind: 'ADDITION', label: 'Bonus' },
      { userId: 'owner', kind: 'ADDITION', source: 'CASH', label: 'Bonus' },
    ],
    [
      'chargeWithdrawal',
      {
        ...common,
        kind: 'WITHDRAWAL',
        reason: { type: 'CHARGE', recurringChargeId: 'groceries' },
        label: 'Market',
      },
      { recurringChargeId: 'groceries', source: 'CASH', note: 'Market' },
    ],
    [
      'savingsTransfer',
      { ...common, kind: 'WITHDRAWAL', reason: { type: 'TRANSFER' } },
      { userId: 'owner', from: 'CASH', note: null },
    ],
  ];

// In-memory tables, no database.
function repository() {
  const tables: Record<string, Map<string, any>> = {};
  const table = (name: string) => {
    const rows = (tables[name] = new Map<string, any>());
    return {
      create: async ({ data }: any) => rows.set(data.id, data),
      findUnique: async ({ where }: any) => {
        const row = rows.get(where.id);
        if (!row || name !== 'chargeWithdrawal') return row ?? null;
        // The owner of a withdrawal is read from its charge.
        return { ...row, recurringCharge: { userId: 'owner' } };
      },
      update: async ({ where, data }: any) =>
        rows.set(where.id, { ...rows.get(where.id), ...data }),
      delete: async ({ where }: any) => rows.delete(where.id),
    };
  };
  const prisma = {
    manualSavingsEvent: table('manualSavingsEvent'),
    chargeWithdrawal: table('chargeWithdrawal'),
    savingsTransfer: table('savingsTransfer'),
  };
  const repo = new ManualSavingsEventRepository(
    prisma as unknown as PrismaService,
    new ManualSavingsEventMapper(),
    new EventEmitter2(),
  );
  const rowCounts = () =>
    Object.fromEntries(
      Object.entries(tables).map(([name, rows]) => [name, rows.size]),
    );
  return { repo, tables, rowCounts };
}

const empty = {
  manualSavingsEvent: 0,
  chargeWithdrawal: 0,
  savingsTransfer: 0,
};

beforeEach(() => {
  jest.spyOn(RequestContextService, 'getContext').mockReturnValue({
    requestId: 'test',
  } as ReturnType<typeof RequestContextService.getContext>);
});
afterEach(() => jest.restoreAllMocks());

describe('ManualSavingsEventRepository', () => {
  it.each(movements)(
    'writes to %s only, with its own columns',
    async (name, props, columns) => {
      // Arrange
      const { repo, tables, rowCounts } = repository();
      const entity = ManualSavingsEventEntity.create(props);

      // Act
      await repo.insert(entity);

      // Assert
      expect(rowCounts()).toEqual({ ...empty, [name]: 1 });
      expect(tables[name].get(entity.id)).toEqual({
        id: entity.id,
        amount: 3000,
        date: common.date,
        isSettled: false,
        createdAt: entity.createdAt,
        updatedAt: entity.updatedAt,
        ...columns,
      });
    },
  );

  it.each(movements)(
    'finds, settles and deletes a movement of %s',
    async (_, props) => {
      // Arrange
      const { repo, rowCounts } = repository();
      const entity = ManualSavingsEventEntity.create(props);
      await repo.insert(entity);

      // Act
      const found = (await repo.findOneById(entity.id)).unwrap();
      found.settle();
      await repo.save(found);
      const settled = (await repo.findOneById(entity.id)).unwrap();
      await repo.delete(settled);

      // Assert
      expect(settled.getProps()).toEqual({
        ...entity.getProps(),
        isSettled: true,
      });
      expect(rowCounts()).toEqual(empty);
    },
  );

  it('finds nothing for an unknown id', async () => {
    // Act
    const found = await repository().repo.findOneById('unknown');

    // Assert
    expect(found.isNone()).toBe(true);
  });
});
