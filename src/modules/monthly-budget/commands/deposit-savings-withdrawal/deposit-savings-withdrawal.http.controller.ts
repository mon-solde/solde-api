import {
  Controller,
  ForbiddenException,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Patch,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';
import { match, Result } from 'oxide.ts';
import { routesV1 } from '@config/app.routes';
import { ApiErrorResponse } from '@libs/api/api-error.response';
import { CurrentUser } from '@modules/auth/current-user.decorator';
import { AuthenticatedUser } from '@modules/auth/domain/authenticated-user';
import {
  MonthlyBudgetAccessDeniedError,
  MonthlyBudgetNotFoundError,
  SavingsWithdrawalNotFoundError,
} from '../../domain/monthly-budget.errors';
import { DepositSavingsWithdrawalCommand } from './deposit-savings-withdrawal.service';

@Controller(routesV1.version)
export class DepositSavingsWithdrawalHttpController {
  constructor(private readonly commandBus: CommandBus) {}

  @Patch(routesV1.monthlyBudget.savingsWithdrawalDeposit)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Mark a budget savings withdrawal as deposited into savings',
  })
  @ApiResponse({ status: HttpStatus.NO_CONTENT })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, type: ApiErrorResponse })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, type: ApiErrorResponse })
  async deposit(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') budgetId: string,
    @Param('withdrawalId') withdrawalId: string,
  ): Promise<void> {
    const result: Result<
      void,
      | MonthlyBudgetNotFoundError
      | MonthlyBudgetAccessDeniedError
      | SavingsWithdrawalNotFoundError
    > = await this.commandBus.execute(
      new DepositSavingsWithdrawalCommand({
        budgetId,
        withdrawalId,
        requesterId: user.id,
      }),
    );

    match(result, {
      Ok: () => undefined,
      Err: (error) => {
        if (
          error instanceof MonthlyBudgetNotFoundError ||
          error instanceof SavingsWithdrawalNotFoundError
        )
          throw new NotFoundException(error.message);
        if (error instanceof MonthlyBudgetAccessDeniedError)
          throw new ForbiddenException(error.message);
        throw error;
      },
    });
  }
}
