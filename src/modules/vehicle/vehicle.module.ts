import { Logger, Module, Provider } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { VEHICLE_REPOSITORY } from './vehicle.di-tokens';
import { VehicleMapper } from './vehicle.mapper';
import { VehicleRepository } from './database/vehicle.repository';
import { CreateVehicleHttpController } from './commands/create-vehicle/create-vehicle.http.controller';
import { CreateVehicleService } from './commands/create-vehicle/create-vehicle.service';
import { AddExpenseHttpController } from './commands/add-expense/add-expense.http.controller';
import { AddExpenseService } from './commands/add-expense/add-expense.service';
import { UpdateExpenseHttpController } from './commands/update-expense/update-expense.http.controller';
import { UpdateExpenseService } from './commands/update-expense/update-expense.service';
import { DeleteExpenseHttpController } from './commands/delete-expense/delete-expense.http.controller';
import { DeleteExpenseService } from './commands/delete-expense/delete-expense.service';
import { AddEventHttpController } from './commands/add-event/add-event.http.controller';
import { AddEventService } from './commands/add-event/add-event.service';
import { UpdateEventHttpController } from './commands/update-event/update-event.http.controller';
import { UpdateEventService } from './commands/update-event/update-event.service';
import { DeleteEventHttpController } from './commands/delete-event/delete-event.http.controller';
import { DeleteEventService } from './commands/delete-event/delete-event.service';
import { UpdateVehicleParticipantsHttpController } from './commands/update-vehicle-participants/update-vehicle-participants.http.controller';
import { UpdateVehicleParticipantsService } from './commands/update-vehicle-participants/update-vehicle-participants.service';
import { DeclareSaleHttpController } from './commands/declare-sale/declare-sale.http.controller';
import { DeclareSaleService } from './commands/declare-sale/declare-sale.service';
import { SettleExpenseHttpController } from './commands/settle-expense/settle-expense.http.controller';
import { SettleExpenseService } from './commands/settle-expense/settle-expense.service';
import { SettleSaleHttpController } from './commands/settle-sale/settle-sale.http.controller';
import { SettleSaleService } from './commands/settle-sale/settle-sale.service';
import { DeleteVehicleHttpController } from './commands/delete-vehicle/delete-vehicle.http.controller';
import { DeleteVehicleService } from './commands/delete-vehicle/delete-vehicle.service';
import { FindVehiclesHttpController } from './queries/find-vehicles/find-vehicles.http.controller';
import { FindVehiclesQueryHandler } from './queries/find-vehicles/find-vehicles.query-handler';
import { GetVehicleDetailHttpController } from './queries/get-vehicle-detail/get-vehicle-detail.http.controller';
import { GetVehicleDetailQueryHandler } from './queries/get-vehicle-detail/get-vehicle-detail.query-handler';
import { AddTaskHttpController } from './commands/add-task/add-task.http.controller';
import { AddTaskService } from './commands/add-task/add-task.service';
import { UpdateTaskHttpController } from './commands/update-task/update-task.http.controller';
import { UpdateTaskService } from './commands/update-task/update-task.service';
import { DeleteTaskHttpController } from './commands/delete-task/delete-task.http.controller';
import { DeleteTaskService } from './commands/delete-task/delete-task.service';
import { CompleteTaskHttpController } from './commands/complete-task/complete-task.http.controller';
import { CompleteTaskService } from './commands/complete-task/complete-task.service';
import { ReopenTaskHttpController } from './commands/reopen-task/reopen-task.http.controller';
import { ReopenTaskService } from './commands/reopen-task/reopen-task.service';
import { FindTasksHttpController } from './queries/find-tasks/find-tasks.http.controller';
import { FindTasksQueryHandler } from './queries/find-tasks/find-tasks.query-handler';

const httpControllers = [
  CreateVehicleHttpController,
  AddExpenseHttpController,
  UpdateExpenseHttpController,
  DeleteExpenseHttpController,
  AddEventHttpController,
  UpdateEventHttpController,
  DeleteEventHttpController,
  UpdateVehicleParticipantsHttpController,
  DeclareSaleHttpController,
  SettleExpenseHttpController,
  SettleSaleHttpController,
  DeleteVehicleHttpController,
  FindVehiclesHttpController,
  AddTaskHttpController,
  UpdateTaskHttpController,
  DeleteTaskHttpController,
  CompleteTaskHttpController,
  ReopenTaskHttpController,
  FindTasksHttpController,
  GetVehicleDetailHttpController,
];

const commandHandlers: Provider[] = [
  CreateVehicleService,
  AddExpenseService,
  UpdateExpenseService,
  DeleteExpenseService,
  AddEventService,
  UpdateEventService,
  DeleteEventService,
  UpdateVehicleParticipantsService,
  DeclareSaleService,
  SettleExpenseService,
  SettleSaleService,
  DeleteVehicleService,
  AddTaskService,
  UpdateTaskService,
  DeleteTaskService,
  CompleteTaskService,
  ReopenTaskService,
];

const queryHandlers: Provider[] = [
  FindVehiclesQueryHandler,
  GetVehicleDetailQueryHandler,
  FindTasksQueryHandler,
];

const mappers: Provider[] = [VehicleMapper];

const repositories: Provider[] = [
  { provide: VEHICLE_REPOSITORY, useClass: VehicleRepository },
];

@Module({
  imports: [CqrsModule],
  controllers: [...httpControllers],
  providers: [
    Logger,
    ...repositories,
    ...commandHandlers,
    ...queryHandlers,
    ...mappers,
  ],
})
export class VehicleModule {}
