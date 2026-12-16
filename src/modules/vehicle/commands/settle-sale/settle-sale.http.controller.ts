import {
  Controller,
  ForbiddenException,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Patch,
  UnprocessableEntityException,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';
import { match, Result } from 'oxide.ts';
import { routesV1 } from '@config/app.routes';
import { ApiErrorResponse } from '@libs/api/api-error.response';
import { CurrentUser } from '@modules/auth/current-user.decorator';
import { AuthenticatedUser } from '@modules/auth/domain/authenticated-user';
import {
  VehicleAccessDeniedError,
  VehicleNotFoundError,
  VehicleNotSoldError,
} from '@modules/vehicle/domain/vehicle.errors';
import { SettleSaleCommand } from './settle-sale.command';

@Controller(routesV1.version)
export class SettleSaleHttpController {
  constructor(private readonly commandBus: CommandBus) {}

  @ApiOperation({
    summary: 'Mark the sale proceeds as deposited into savings',
  })
  @ApiResponse({ status: HttpStatus.NO_CONTENT })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, type: ApiErrorResponse })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, type: ApiErrorResponse })
  @ApiResponse({
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    type: ApiErrorResponse,
  })
  @Patch(routesV1.vehicle.saleDeposit)
  @HttpCode(HttpStatus.NO_CONTENT)
  async settle(
    @CurrentUser() user: AuthenticatedUser,
    @Param('vehicleId') vehicleId: string,
  ): Promise<void> {
    const command = new SettleSaleCommand({
      vehicleId,
      requesterId: user.id,
    });

    const result: Result<
      void,
      VehicleNotFoundError | VehicleAccessDeniedError | VehicleNotSoldError
    > = await this.commandBus.execute(command);

    match(result, {
      Ok: () => undefined,
      Err: (error) => {
        if (error instanceof VehicleNotFoundError)
          throw new NotFoundException(error.message);
        if (error instanceof VehicleAccessDeniedError)
          throw new ForbiddenException(error.message);
        if (error instanceof VehicleNotSoldError)
          throw new UnprocessableEntityException(error.message);
        throw error;
      },
    });
  }
}
