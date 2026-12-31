import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Ok, Result } from 'oxide.ts';
import { PrismaService } from '@libs/db/prisma.service';
import { OrderBy, Paginated } from '@libs/ddd';
import { PaginatedParams, PaginatedQueryBase } from '@libs/ddd/query.base';

export class FindIncomeSourcesQuery extends PaginatedQueryBase {
  readonly userId: string;
  readonly status?: 'ACTIVE' | 'INACTIVE';
  readonly search?: string;

  constructor(props: PaginatedParams<FindIncomeSourcesQuery>) {
    super(props);
    this.userId = props.userId;
    this.status = props.status;
    this.search = props.search;
  }
}

export type IncomeSourceListItem = {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  amount: number;
  expectedDay: number | null;
  isActive: boolean;
};

function buildOrderBy(orderBy: OrderBy) {
  switch (orderBy.field) {
    case 'amount':
      return [{ amount: orderBy.param }, { name: 'asc' as const }];
    case 'expectedDay':
      return [
        { expectedDay: { sort: orderBy.param, nulls: 'last' as const } },
        { name: 'asc' as const },
      ];
    default:
      return [{ name: orderBy.param }];
  }
}

@QueryHandler(FindIncomeSourcesQuery)
export class FindIncomeSourcesQueryHandler implements IQueryHandler {
  constructor(private readonly prisma: PrismaService) {}

  // name/amount/expectedDay live on the current version, not on the source itself:
  // find each source's current version first, then sort/filter/paginate on
  // those rows (same approach as FindRecurringChargesQueryHandler).
  async execute(
    query: FindIncomeSourcesQuery,
  ): Promise<Result<Paginated<IncomeSourceListItem>, never>> {
    const currentVersions = await this.prisma.incomeSourceHistory.findMany({
      where: {
        incomeSource: { userId: query.userId, deletedAt: null },
      },
      distinct: ['incomeSourceId'],
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });

    const historyWhere = {
      id: { in: currentVersions.map((v) => v.id) },
      ...(query.status ? { isActive: query.status === 'ACTIVE' } : {}),
      ...(query.search
        ? { name: { contains: query.search, mode: 'insensitive' as const } }
        : {}),
    };

    const [histories, count] = await Promise.all([
      this.prisma.incomeSourceHistory.findMany({
        where: historyWhere,
        include: { incomeSource: true },
        orderBy: buildOrderBy(query.orderBy),
        take: query.limit,
        skip: query.offset,
      }),
      this.prisma.incomeSourceHistory.count({ where: historyWhere }),
    ]);

    const data: IncomeSourceListItem[] = histories.map((h) => {
      const source = h.incomeSource;
      return {
        id: source.id,
        createdAt: source.createdAt,
        updatedAt: source.updatedAt,
        name: h.name,
        amount: h.amount,
        expectedDay: h.expectedDay,
        isActive: h.isActive,
      };
    });

    return Ok(
      new Paginated({ data, count, limit: query.limit, page: query.page }),
    );
  }
}
