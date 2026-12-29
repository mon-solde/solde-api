import { PrismaService } from '@libs/db/prisma.service';
import {
  FindRecurringChargesQuery,
  FindRecurringChargesQueryHandler,
} from './find-recurring-charges.query-handler';

type Charge = {
  name: string;
  amount: number;
  type: 'AUTOMATIC' | 'MANUAL';
  isActive?: boolean;
};

const charges: Charge[] = [
  { name: 'Loyer', amount: 80000, type: 'AUTOMATIC' },
  { name: 'Assurance auto', amount: 4550, type: 'AUTOMATIC' },
  { name: 'Aide famille', amount: 10000, type: 'MANUAL' },
  { name: 'Ancienne salle', amount: 2999, type: 'MANUAL', isActive: false },
];

// The handler only reads through prisma.recurringChargeHistory: a stub that
// applies the few `where` clauses it uses is enough, no database.
async function findCharges(
  rows: Charge[],
  filters: {
    status?: 'ACTIVE' | 'INACTIVE';
    type?: 'AUTOMATIC' | 'MANUAL';
    search?: string;
    limit?: number;
  } = {},
) {
  const versions = rows.map((charge, index) => ({
    id: `version-${index}`,
    dueDay: null,
    ...charge,
    recurringCharge: {
      id: `charge-${index}`,
      createdAt: new Date('2026-12-01'),
      updatedAt: new Date('2026-12-01'),
      inactiveAt: charge.isActive === false ? new Date('2026-12-10') : null,
    },
  }));

  const matching = (where: any) =>
    versions.filter((v) => {
      const inactiveAt = where.recurringCharge?.inactiveAt;
      if (inactiveAt === null && v.recurringCharge.inactiveAt) return false;
      if (inactiveAt?.not === null && !v.recurringCharge.inactiveAt)
        return false;
      if (where.id && !where.id.in.includes(v.id)) return false;
      if (where.type && v.type !== where.type) return false;
      const search = where.name?.contains.toLowerCase();
      return !search || v.name.toLowerCase().includes(search);
    });

  const prisma = {
    recurringChargeHistory: {
      findMany: async ({ where, take }: any) => matching(where).slice(0, take),
      count: async ({ where }: any) => matching(where).length,
    },
  } as unknown as PrismaService;

  const result = await new FindRecurringChargesQueryHandler(prisma).execute(
    new FindRecurringChargesQuery({
      userId: 'owner',
      limit: 10,
      page: 0,
      orderBy: { field: 'name', param: 'asc' },
      ...filters,
    }),
  );
  return result.unwrap();
}

describe('FindRecurringChargesQueryHandler', () => {
  it('splits the totals between automatic and manual charges', async () => {
    const { totals } = await findCharges(charges, { status: 'ACTIVE' });

    expect(totals).toEqual({ automatic: 84550, manual: 10000, total: 94550 });
  });

  it('counts every matching charge, not only the current page', async () => {
    const { data, totals } = await findCharges(charges, {
      status: 'ACTIVE',
      limit: 1,
    });

    expect(data).toHaveLength(1);
    expect(totals.total).toBe(94550);
  });

  it('follows the status filter', async () => {
    const inactive = await findCharges(charges, { status: 'INACTIVE' });
    const all = await findCharges(charges);

    expect(inactive.totals).toEqual({
      automatic: 0,
      manual: 2999,
      total: 2999,
    });
    expect(all.totals.total).toBe(97549);
  });

  it('follows the type filter and the search', async () => {
    const byType = await findCharges(charges, {
      status: 'ACTIVE',
      type: 'MANUAL',
    });
    const bySearch = await findCharges(charges, {
      status: 'ACTIVE',
      search: 'assurance',
    });

    expect(byType.totals).toEqual({
      automatic: 0,
      manual: 10000,
      total: 10000,
    });
    expect(bySearch.totals).toEqual({
      automatic: 4550,
      manual: 0,
      total: 4550,
    });
  });

  it('returns zero totals when there is no charge', async () => {
    const { totals } = await findCharges([]);

    expect(totals).toEqual({ automatic: 0, manual: 0, total: 0 });
  });
});
