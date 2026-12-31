import {
  Controller,
  Get,
  HttpStatus,
  NotFoundException,
  Param,
  ParseIntPipe,
} from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';
import { match, Result } from 'oxide.ts';
import { routesV1 } from '@config/app.routes';
import { ApiErrorResponse } from '@libs/api/api-error.response';
import { CurrentUser } from '@modules/auth/current-user.decorator';
import { AuthenticatedUser } from '@modules/auth/domain/authenticated-user';
import { MonthlyBudgetResponseDto } from '../../dtos/monthly-budget.response.dto';
import { MonthlyBudgetNotFoundError } from '../../domain/monthly-budget.errors';
import { MonthlyBudget } from '../../domain/monthly-budget';
import { MonthlyBudgetMapper } from '../../monthly-budget.mapper';
import { FindMonthlyBudgetQuery } from './find-monthly-budget.query-handler';

@Controller(routesV1.version)
export class FindMonthlyBudgetHttpController {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly mapper: MonthlyBudgetMapper,
  ) {}

  @Get(routesV1.monthlyBudget.byYearMonth)
  @ApiOperation({ summary: 'Find a monthly budget by year and month' })
  @ApiResponse({ status: HttpStatus.OK, type: MonthlyBudgetResponseDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, type: ApiErrorResponse })
  async find(
    @CurrentUser() user: AuthenticatedUser,
    @Param('year', ParseIntPipe) year: number,
    @Param('month', ParseIntPipe) month: number,
  ): Promise<MonthlyBudgetResponseDto> {
    const result: Result<MonthlyBudget, MonthlyBudgetNotFoundError> =
      await this.queryBus.execute(
        new FindMonthlyBudgetQuery({ userId: user.id, year, month }),
      );

    return match(result, {
      Ok: (budget) => this.mapper.toResponse(budget),
      Err: (error) => {
        if (error instanceof MonthlyBudgetNotFoundError)
          throw new NotFoundException(error.message);
        throw error;
      },
    });
  }
}
