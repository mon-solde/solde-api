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
  VehicleAccessDeniedError,
  VehicleNotFoundError,
  VehicleTaskNotFoundError,
} from '@modules/vehicle/domain/vehicle.errors';
import { UpdateTaskCommand } from './update-task.command';
import { UpdateTaskRequestDto } from './update-task.request.dto';

@Controller(routesV1.version)
export class UpdateTaskHttpController {
  constructor(private readonly commandBus: CommandBus) {}

  @ApiOperation({ summary: 'Rename a vehicle task' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, type: ApiErrorResponse })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, type: ApiErrorResponse })
  @Put(routesV1.vehicle.taskById)
  @HttpCode(HttpStatus.NO_CONTENT)
  async handle(
    @CurrentUser() user: AuthenticatedUser,
    @Param('vehicleId') vehicleId: string,
    @Param('taskId') taskId: string,
    @Body() body: UpdateTaskRequestDto,
  ): Promise<void> {
    const command = new UpdateTaskCommand({
      vehicleId,
      taskId,
      requesterId: user.id,
      label: body.label,
    });

    const result: Result<
      void,
      VehicleAccessDeniedError | VehicleNotFoundError | VehicleTaskNotFoundError
    > = await this.commandBus.execute(command);

    match(result, {
      Ok: () => undefined,
      Err: (error) => {
        if (
          error instanceof VehicleNotFoundError ||
          error instanceof VehicleTaskNotFoundError
        )
          throw new NotFoundException(error.message);
        if (error instanceof VehicleAccessDeniedError)
          throw new ForbiddenException(error.message);
        throw error;
      },
    });
  }
}
