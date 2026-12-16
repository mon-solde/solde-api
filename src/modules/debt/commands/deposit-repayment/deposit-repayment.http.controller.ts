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
  DebtAccessDeniedError,
  DebtNotFoundError,
  RepaymentNotFoundError,
} from '../../domain/debt.errors';
import { DepositRepaymentCommand } from './deposit-repayment.command';

@Controller(routesV1.version)
export class DepositRepaymentHttpController {
  constructor(private readonly commandBus: CommandBus) {}

  @Patch(routesV1.debt.repaymentDeposit)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Mark a received repayment as deposited into savings',
  })
  @ApiResponse({ status: HttpStatus.NO_CONTENT })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, type: ApiErrorResponse })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, type: ApiErrorResponse })
  async deposit(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') debtId: string,
    @Param('repaymentId') repaymentId: string,
  ): Promise<void> {
    const result: Result<
      void,
      DebtNotFoundError | DebtAccessDeniedError | RepaymentNotFoundError
    > = await this.commandBus.execute(
      new DepositRepaymentCommand({
        debtId,
        repaymentId,
        requesterId: user.id,
      }),
    );

    match(result, {
      Ok: () => undefined,
      Err: (error) => {
        if (
          error instanceof DebtNotFoundError ||
          error instanceof RepaymentNotFoundError
        )
          throw new NotFoundException(error.message);
        if (error instanceof DebtAccessDeniedError)
          throw new ForbiddenException(error.message);
        throw error;
      },
    });
  }
}
