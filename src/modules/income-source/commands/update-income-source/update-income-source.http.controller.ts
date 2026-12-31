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
import { UpdateIncomeSourceCommand } from './update-income-source.command';
import { UpdateIncomeSourceRequestDto } from './update-income-source.request.dto';

@Controller(routesV1.version)
export class UpdateIncomeSourceHttpController {
  constructor(private readonly commandBus: CommandBus) {}

  @Put(routesV1.incomeSource.byId)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Update an income source' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, type: ApiErrorResponse })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, type: ApiErrorResponse })
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') incomeSourceId: string,
    @Body() body: UpdateIncomeSourceRequestDto,
  ): Promise<void> {
    const result: Result<
      boolean,
      IncomeSourceNotFoundError | IncomeSourceAccessDeniedError
    > = await this.commandBus.execute(
      new UpdateIncomeSourceCommand({
        incomeSourceId,
        requesterId: user.id,
        name: body.name,
        amount: body.amount,
        expectedDay: body.expectedDay,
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
