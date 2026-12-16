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
  ExpenseNotFoundError,
  VehicleAccessDeniedError,
  VehicleNotFoundError,
} from '@modules/vehicle/domain/vehicle.errors';
import { SettleExpenseCommand } from './settle-expense.command';

@Controller(routesV1.version)
export class SettleExpenseHttpController {
  constructor(private readonly commandBus: CommandBus) {}

  @ApiOperation({
    summary: "Mark the owner's payments on an expense as actually paid out",
  })
  @ApiResponse({ status: HttpStatus.NO_CONTENT })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, type: ApiErrorResponse })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, type: ApiErrorResponse })
  @Patch(routesV1.vehicle.expensePayment)
  @HttpCode(HttpStatus.NO_CONTENT)
  async settle(
    @CurrentUser() user: AuthenticatedUser,
    @Param('vehicleId') vehicleId: string,
    @Param('expenseId') expenseId: string,
  ): Promise<void> {
    const command = new SettleExpenseCommand({
      vehicleId,
      expenseId,
      requesterId: user.id,
    });

    const result: Result<
      void,
      VehicleNotFoundError | VehicleAccessDeniedError | ExpenseNotFoundError
    > = await this.commandBus.execute(command);

    match(result, {
      Ok: () => undefined,
      Err: (error) => {
        if (
          error instanceof VehicleNotFoundError ||
          error instanceof ExpenseNotFoundError
        )
          throw new NotFoundException(error.message);
        if (error instanceof VehicleAccessDeniedError)
          throw new ForbiddenException(error.message);
        throw error;
      },
    });
  }
}
