import {
  Body,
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
  IncomeSourceAccessDeniedError,
  IncomeSourceNotFoundError,
} from '../../domain/income-source.errors';
import { DeactivateIncomeSourceCommand } from './deactivate-income-source.service';
import { DeactivateIncomeSourceRequestDto } from './deactivate-income-source.request.dto';

@Controller(routesV1.version)
export class DeactivateIncomeSourceHttpController {
  constructor(private readonly commandBus: CommandBus) {}

  @Patch(routesV1.incomeSource.deactivate)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Deactivate an income source' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, type: ApiErrorResponse })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, type: ApiErrorResponse })
  async deactivate(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') incomeSourceId: string,
    @Body() body: DeactivateIncomeSourceRequestDto,
  ): Promise<void> {
    const result: Result<
      boolean,
      IncomeSourceNotFoundError | IncomeSourceAccessDeniedError
    > = await this.commandBus.execute(
      new DeactivateIncomeSourceCommand({
        incomeSourceId,
        requesterId: user.id,
        appliesToCurrentMonth: body.appliesToCurrentMonth,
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
