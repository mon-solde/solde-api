import { Controller, Get, HttpStatus, Query } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Result } from 'oxide.ts';
import { routesV1 } from '@config/app.routes';
import { Paginated } from '@libs/ddd';
import { CurrentUser } from '@modules/auth/current-user.decorator';
import { AuthenticatedUser } from '@modules/auth/domain/authenticated-user';
import { FindTasksQuery, TaskListItem } from './find-tasks.query-handler';
import { FindTasksRequestDto } from './find-tasks.request.dto';

@Controller(routesV1.version)
export class FindTasksHttpController {
  constructor(private readonly queryBus: QueryBus) {}

  @Get(routesV1.vehicle.allTasks)
  @ApiOperation({ summary: 'Find things to do across vehicles' })
  @ApiResponse({ status: HttpStatus.OK })
  async findTasks(
    @CurrentUser() user: AuthenticatedUser,
    @Query() queryParams: FindTasksRequestDto,
  ): Promise<Paginated<TaskListItem>> {
    const query = new FindTasksQuery({
      ownerId: user.id,
      vehicleId: queryParams.vehicleId,
      status: queryParams.status,
      search: queryParams.search,
      limit: queryParams.limit,
      page: queryParams.page,
      orderBy: {
        field: queryParams.sortBy ?? 'createdAt',
        param: queryParams.sortOrder,
      },
    });
    const result: Result<
      Paginated<TaskListItem>,
      never
    > = await this.queryBus.execute(query);
    return result.unwrap();
  }
}
