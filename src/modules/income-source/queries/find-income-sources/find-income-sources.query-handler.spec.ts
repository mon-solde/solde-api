import { PrismaService } from '@libs/db/prisma.service';
import {
  FindIncomeSourcesQuery,
  FindIncomeSourcesQueryHandler,
} from './find-income-sources.query-handler';

type Source = {
  name: string;
  amount: number;
  isActive: boolean;
  isDeleted: boolean;
};

const sources: Source[] = [
  { name: 'Salary', amount: 150000, isActive: true, isDeleted: false },
  { name: 'Tutoring', amount: 15000, isActive: true, isDeleted: false },
  { name: 'Old job', amount: 90000, isActive: false, isDeleted: false },
  { name: 'Mistake', amount: 100, isActive: true, isDeleted: true },
];

// The handler only reads through prisma.incomeSourceHistory: a stub that
// applies the few `where` clauses it uses is enough, no database.
async function findSources(filters: {
  status?: 'ACTIVE' | 'INACTIVE';
  search?: string;
  limit?: number;
}) {
  // Every source also has an older, active version: only the current one may
  // decide its status.
  const versions = sources.flatMap((source, index) => {
    const current = {
      id: `version-${index}`,
      expectedDay: null,
      ...source,
      incomeSource: {
        id: `source-${index}`,
        createdAt: new Date('2026-12-01'),
        updatedAt: new Date('2026-12-01'),
      },
    };
    return [current, { ...current, id: `old-${index}`, isActive: true }];
  });

  const matching = (where: any) =>
    versions.filter((v) => {
      if (where.incomeSource?.deletedAt === null && v.isDeleted) return false;
      if (where.id && !where.id.in.includes(v.id)) return false;
      if (where.isActive !== undefined && v.isActive !== where.isActive)
        return false;
      const search = where.name?.contains.toLowerCase();
      return !search || v.name.toLowerCase().includes(search);
    });

  const prisma = {
    incomeSourceHistory: {
      findMany: async ({ where, take, distinct }: any) =>
        matching(where)
          .filter((v) => !distinct || !v.id.startsWith('old-'))
          .slice(0, take),
      count: async ({ where }: any) => matching(where).length,
    },
  } as unknown as PrismaService;

  const result = await new FindIncomeSourcesQueryHandler(prisma).execute(
    new FindIncomeSourcesQuery({
      userId: 'owner',
      limit: 10,
      page: 0,
      orderBy: { field: 'name', param: 'asc' },
      ...filters,
    }),
  );
  return result.unwrap();
}

describe('FindIncomeSourcesQueryHandler', () => {
  it.each([
    [undefined, ['Salary', 'Tutoring', 'Old job']],
    ['ACTIVE' as const, ['Salary', 'Tutoring']],
    ['INACTIVE' as const, ['Old job']],
  ])(
    'lists the sources with status %s, never deleted ones',
    async (status, expected) => {
      // Act
      const { data } = await findSources({ status });

      // Assert
      expect(data.map((s) => s.name)).toEqual(expected);
    },
  );

  it('follows the search', async () => {
    // Act
    const { data } = await findSources({ search: 'tutor' });

    // Assert
    expect(data.map((s) => s.name)).toEqual(['Tutoring']);
  });

  it('counts every matching source, not only the current page', async () => {
    // Act
    const { data, count } = await findSources({ limit: 1 });

    // Assert
    expect(data).toHaveLength(1);
    expect(count).toBe(3);
  });
});
