import { Controller, Get, HttpStatus, Query } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Result } from 'oxide.ts';
import { routesV1 } from '@config/app.routes';
import { CurrentUser } from '@modules/auth/current-user.decorator';
import { AuthenticatedUser } from '@modules/auth/domain/authenticated-user';
import { IncomeSourceResponseDto } from '../../dtos/income-source.response.dto';
import { IncomeSourcePaginatedResponseDto } from '../../dtos/income-source.paginated.response.dto';
import { Paginated } from '@libs/ddd';
import {
  FindIncomeSourcesQuery,
  IncomeSourceListItem,
} from './find-income-sources.query-handler';
import { FindIncomeSourcesRequestDto } from './find-income-sources.request.dto';

@Controller(routesV1.version)
export class FindIncomeSourcesHttpController {
  constructor(private readonly queryBus: QueryBus) {}

  @Get(routesV1.incomeSource.root)
  @ApiOperation({
    summary: 'Find all income sources for the authenticated user',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    type: IncomeSourcePaginatedResponseDto,
  })
  async findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() queryParams: FindIncomeSourcesRequestDto,
  ): Promise<IncomeSourcePaginatedResponseDto> {
    const result: Result<
      Paginated<IncomeSourceListItem>,
      never
    > = await this.queryBus.execute(
      new FindIncomeSourcesQuery({
        userId: user.id,
        status: queryParams.status,
        search: queryParams.search,
        limit: queryParams.limit,
        page: queryParams.page,
        orderBy: { field: queryParams.sortBy, param: queryParams.sortOrder },
      }),
    );

    const page = result.unwrap();
    return new IncomeSourcePaginatedResponseDto({
      data: page.data.map(
        (c): IncomeSourceResponseDto => ({
          id: c.id,
          createdAt: c.createdAt.toISOString(),
          updatedAt: c.updatedAt.toISOString(),
          name: c.name,
          amount: c.amount,
          expectedDay: c.expectedDay ?? undefined,
          isActive: c.isActive,
        }),
      ),
      count: page.count,
      limit: page.limit,
      page: page.page,
    });
  }
}
