import {
  Controller,
  Delete,
  ForbiddenException,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseIntPipe,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';
import { match, Result } from 'oxide.ts';
import { routesV1 } from '@config/app.routes';
import { ApiErrorResponse } from '@libs/api/api-error.response';
import { CurrentUser } from '@modules/auth/current-user.decorator';
import { AuthenticatedUser } from '@modules/auth/domain/authenticated-user';
import {
  IncomeSourceAccessDeniedError,
  IncomeSourceNotFoundError,
  ReceivedIncomeNotFoundError,
} from '../../domain/income-source.errors';
import { DeleteReceivedIncomeCommand } from './delete-received-income.command';

@Controller(routesV1.version)
export class DeleteReceivedIncomeHttpController {
  constructor(private readonly commandBus: CommandBus) {}

  @Delete(routesV1.incomeSource.receivedIncomeByYearMonth)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Cancel the money received from an income source for a month',
  })
  @ApiResponse({ status: HttpStatus.NO_CONTENT })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, type: ApiErrorResponse })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, type: ApiErrorResponse })
  async delete(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') incomeSourceId: string,
    @Param('year', ParseIntPipe) year: number,
    @Param('month', ParseIntPipe) month: number,
  ): Promise<void> {
    const result: Result<
      boolean,
      | IncomeSourceNotFoundError
      | IncomeSourceAccessDeniedError
      | ReceivedIncomeNotFoundError
    > = await this.commandBus.execute(
      new DeleteReceivedIncomeCommand({
        incomeSourceId,
        requesterId: user.id,
        year,
        month,
      }),
    );

    match(result, {
      Ok: () => undefined,
      Err: (error) => {
        if (
          error instanceof IncomeSourceNotFoundError ||
          error instanceof ReceivedIncomeNotFoundError
        )
          throw new NotFoundException(error.message);
        if (error instanceof IncomeSourceAccessDeniedError)
          throw new ForbiddenException(error.message);
        throw error;
      },
    });
  }
}
