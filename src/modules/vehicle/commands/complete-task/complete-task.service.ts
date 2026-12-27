import { Inject } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Err, Ok, Result } from 'oxide.ts';
import { VehicleRepositoryPort } from '@modules/vehicle/database/vehicle.repository.port';
import { VEHICLE_REPOSITORY } from '@modules/vehicle/vehicle.di-tokens';
import {
  VehicleAccessDeniedError,
  VehicleNotFoundError,
  VehicleTaskNotFoundError,
} from '@modules/vehicle/domain/vehicle.errors';
import { CompleteTaskCommand } from './complete-task.command';

@CommandHandler(CompleteTaskCommand)
export class CompleteTaskService implements ICommandHandler {
  constructor(
    @Inject(VEHICLE_REPOSITORY)
    private readonly vehicleRepo: VehicleRepositoryPort,
  ) {}

  async execute(
    command: CompleteTaskCommand,
  ): Promise<
    Result<
      void,
      VehicleNotFoundError | VehicleAccessDeniedError | VehicleTaskNotFoundError
    >
  > {
    const found = await this.vehicleRepo.findOneById(command.vehicleId);
    if (found.isNone()) return Err(new VehicleNotFoundError());

    const vehicle = found.unwrap();
    if (!vehicle.isOwner(command.requesterId))
      return Err(new VehicleAccessDeniedError());

    const exists = await this.vehicleRepo.transaction(() =>
      this.vehicleRepo.completeTask(
        command.vehicleId,
        command.taskId,
        new Date(),
      ),
    );
    if (!exists) return Err(new VehicleTaskNotFoundError());

    return Ok(undefined);
  }
}
