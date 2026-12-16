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
import { SettleManualSavingsEventCommand } from './settle-savings-event.service';
import {
  ManualSavingsEventAccessDeniedError,
  ManualSavingsEventNotFoundError,
} from '../../domain/savings-event.errors';

@Controller(routesV1.version)
export class SettleManualSavingsEventHttpController {
  constructor(private readonly commandBus: CommandBus) {}

  @Patch(routesV1.savings.settle)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary:
      'Mark a manual savings event as spent (withdrawal) or deposited (addition)',
  })
  @ApiResponse({ status: HttpStatus.NO_CONTENT })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, type: ApiErrorResponse })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, type: ApiErrorResponse })
  async settle(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<void> {
    const result: Result<
      void,
      ManualSavingsEventNotFoundError | ManualSavingsEventAccessDeniedError
    > = await this.commandBus.execute(
      new SettleManualSavingsEventCommand({
        eventId: id,
        requesterId: user.id,
      }),
    );

    match(result, {
      Ok: () => undefined,
      Err: (error) => {
        if (error instanceof ManualSavingsEventNotFoundError)
          throw new NotFoundException(error.message);
        if (error instanceof ManualSavingsEventAccessDeniedError)
          throw new ForbiddenException(error.message);
        throw error;
      },
    });
  }
}
