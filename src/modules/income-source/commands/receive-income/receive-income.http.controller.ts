import {
  Body,
  Controller,
  ForbiddenException,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Put,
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
} from '../../domain/income-source.errors';
import { ReceiveIncomeCommand } from './receive-income.command';
import { ReceiveIncomeRequestDto } from './receive-income.request.dto';

@Controller(routesV1.version)
export class ReceiveIncomeHttpController {
  constructor(private readonly commandBus: CommandBus) {}

  @Put(routesV1.incomeSource.receivedIncomes)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Record the money received from an income source for a month',
  })
  @ApiResponse({ status: HttpStatus.NO_CONTENT })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, type: ApiErrorResponse })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, type: ApiErrorResponse })
  async receive(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') incomeSourceId: string,
    @Body() body: ReceiveIncomeRequestDto,
  ): Promise<void> {
    const result: Result<
      boolean,
      IncomeSourceNotFoundError | IncomeSourceAccessDeniedError
    > = await this.commandBus.execute(
      new ReceiveIncomeCommand({
        incomeSourceId,
        requesterId: user.id,
        year: body.year,
        month: body.month,
        amount: body.amount,
        receivedAt: new Date(body.receivedAt),
      }),
    );

    match(result, {
      Ok: () => undefined,
      Err: (error) => {
        if (error instanceof IncomeSourceNotFoundError)
          throw new NotFoundException(error.message);
        if (error instanceof IncomeSourceAccessDeniedError)
          throw new ForbiddenException(error.message);
        throw error;
      },
    });
  }
}
