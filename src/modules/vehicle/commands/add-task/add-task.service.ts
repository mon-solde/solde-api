import { Inject } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Err, Ok, Result } from 'oxide.ts';
import { randomUUID } from 'crypto';
import { VehicleRepositoryPort } from '@modules/vehicle/database/vehicle.repository.port';
import { VEHICLE_REPOSITORY } from '@modules/vehicle/vehicle.di-tokens';
import {
  VehicleAccessDeniedError,
  VehicleNotFoundError,
} from '@modules/vehicle/domain/vehicle.errors';
import { AddTaskCommand } from './add-task.command';

@CommandHandler(AddTaskCommand)
export class AddTaskService implements ICommandHandler {
  constructor(
    @Inject(VEHICLE_REPOSITORY)
    private readonly vehicleRepo: VehicleRepositoryPort,
  ) {}

  async execute(
    command: AddTaskCommand,
  ): Promise<Result<string, VehicleNotFoundError | VehicleAccessDeniedError>> {
    const found = await this.vehicleRepo.findOneById(command.vehicleId);
    if (found.isNone()) return Err(new VehicleNotFoundError());

    const vehicle = found.unwrap();
    if (!vehicle.isOwner(command.requesterId))
      return Err(new VehicleAccessDeniedError());

    const taskId = randomUUID();
    await this.vehicleRepo.transaction(() =>
      this.vehicleRepo.insertTask({
        id: taskId,
        vehicleId: command.vehicleId,
        label: command.label,
      }),
    );

    return Ok(taskId);
  }
}
