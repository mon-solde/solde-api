import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Ok, Result } from 'oxide.ts';
import { PrismaService } from '@libs/db/prisma.service';
import { OrderBy, Paginated } from '@libs/ddd';
import { PaginatedParams, PaginatedQueryBase } from '@libs/ddd/query.base';

export class FindTasksQuery extends PaginatedQueryBase {
  readonly ownerId: string;
  readonly vehicleId?: string;
  readonly status?: 'TODO' | 'DONE';
  readonly search?: string;

  constructor(props: PaginatedParams<FindTasksQuery>) {
    super(props);
    this.ownerId = props.ownerId;
    this.vehicleId = props.vehicleId;
    this.status = props.status;
    this.search = props.search;
  }
}

export type TaskListItem = {
  id: string;
  label: string;
  vehicleId: string;
  vehicleName: string;
  createdAt: Date;
  doneAt: Date | null;
};

// The id breaks ties, so that pages never overlap.
function buildOrderBy(orderBy: OrderBy) {
  const direction = orderBy.param;
  switch (orderBy.field) {
    case 'label':
      return [{ label: direction }, { id: direction }];
    case 'vehicleName':
      return [
        { vehicle: { name: direction } },
        { createdAt: direction },
        { id: direction },
      ];
    default:
      return [{ createdAt: direction }, { id: direction }];
  }
}

@QueryHandler(FindTasksQuery)
export class FindTasksQueryHandler implements IQueryHandler {
  constructor(private readonly prisma: PrismaService) {}

  async execute(
    query: FindTasksQuery,
  ): Promise<Result<Paginated<TaskListItem>, never>> {
    const where = {
      vehicle: {
        ownerId: query.ownerId,
        // A sold vehicle has nothing left to do, unless asked for by name.
        ...(query.vehicleId ? {} : { soldVehicle: { is: null } }),
      },
      ...(query.vehicleId ? { vehicleId: query.vehicleId } : {}),
      ...(query.status === 'TODO'
        ? { completion: { is: null } }
        : query.status === 'DONE'
        ? { completion: { isNot: null } }
        : {}),
      ...(query.search
        ? { label: { contains: query.search, mode: 'insensitive' as const } }
        : {}),
    };

    const [tasks, count] = await Promise.all([
      this.prisma.vehicleTask.findMany({
        where,
        include: { vehicle: { select: { name: true } }, completion: true },
        orderBy: buildOrderBy(query.orderBy),
        take: query.limit,
        skip: query.offset,
      }),
      this.prisma.vehicleTask.count({ where }),
    ]);

    const data: TaskListItem[] = tasks.map((t) => ({
      id: t.id,
      label: t.label,
      vehicleId: t.vehicleId,
      vehicleName: t.vehicle.name,
      createdAt: t.createdAt,
      doneAt: t.completion?.doneAt ?? null,
    }));

    return Ok(
      new Paginated({ data, count, limit: query.limit, page: query.page }),
    );
  }
}
