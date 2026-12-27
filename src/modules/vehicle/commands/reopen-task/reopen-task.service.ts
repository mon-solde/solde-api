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
import { ReopenTaskCommand } from './reopen-task.command';

@CommandHandler(ReopenTaskCommand)
export class ReopenTaskService implements ICommandHandler {
  constructor(
    @Inject(VEHICLE_REPOSITORY)
    private readonly vehicleRepo: VehicleRepositoryPort,
  ) {}

  async execute(
    command: ReopenTaskCommand,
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
      this.vehicleRepo.reopenTask(command.vehicleId, command.taskId),
    );
    if (!exists) return Err(new VehicleTaskNotFoundError());

    return Ok(undefined);
  }
}
