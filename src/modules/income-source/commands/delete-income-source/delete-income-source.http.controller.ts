import {
  Controller,
  Delete,
  ForbiddenException,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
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
import { DeleteIncomeSourceCommand } from './delete-income-source.service';

@Controller(routesV1.version)
export class DeleteIncomeSourceHttpController {
  constructor(private readonly commandBus: CommandBus) {}

  @Delete(routesV1.incomeSource.byId)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete an income source' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, type: ApiErrorResponse })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, type: ApiErrorResponse })
  async delete(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') incomeSourceId: string,
  ): Promise<void> {
    const result: Result<
      boolean,
      IncomeSourceNotFoundError | IncomeSourceAccessDeniedError
    > = await this.commandBus.execute(
      new DeleteIncomeSourceCommand({ incomeSourceId, requesterId: user.id }),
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
