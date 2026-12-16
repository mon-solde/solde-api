import { Inject } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Err, Ok, Result } from 'oxide.ts';
import { VehicleRepositoryPort } from '@modules/vehicle/database/vehicle.repository.port';
import { VEHICLE_REPOSITORY } from '@modules/vehicle/vehicle.di-tokens';
import {
  VehicleAccessDeniedError,
  VehicleNotFoundError,
  VehicleNotSoldError,
} from '@modules/vehicle/domain/vehicle.errors';
import { SettleSaleCommand } from './settle-sale.command';

@CommandHandler(SettleSaleCommand)
export class SettleSaleService implements ICommandHandler {
  constructor(
    @Inject(VEHICLE_REPOSITORY)
    private readonly vehicleRepo: VehicleRepositoryPort,
  ) {}

  async execute(
    command: SettleSaleCommand,
  ): Promise<
    Result<
      void,
      VehicleNotFoundError | VehicleAccessDeniedError | VehicleNotSoldError
    >
  > {
    const found = await this.vehicleRepo.findOneById(command.vehicleId);
    if (found.isNone()) return Err(new VehicleNotFoundError());

    const vehicle = found.unwrap();
    if (!vehicle.isOwner(command.requesterId))
      return Err(new VehicleAccessDeniedError());

    const marked = vehicle.markSaleDeposited();
    if (marked.isErr()) return marked;

    await this.vehicleRepo.transaction(() =>
      this.vehicleRepo.markSaleDeposited(command.vehicleId),
    );
    return Ok(undefined);
  }
}
