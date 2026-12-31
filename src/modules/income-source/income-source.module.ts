import { Logger, Module, Provider } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { INCOME_SOURCE_REPOSITORY } from './income-source.di-tokens';
import { IncomeSourceRepository } from './database/income-source.repository';
import { IncomeSourceMapper } from './income-source.mapper';
import { CreateIncomeSourceHttpController } from './commands/create-income-source/create-income-source.http.controller';
import { CreateIncomeSourceService } from './commands/create-income-source/create-income-source.service';
import { UpdateIncomeSourceHttpController } from './commands/update-income-source/update-income-source.http.controller';
import { UpdateIncomeSourceService } from './commands/update-income-source/update-income-source.service';
import { DeleteIncomeSourceHttpController } from './commands/delete-income-source/delete-income-source.http.controller';
import { DeleteIncomeSourceService } from './commands/delete-income-source/delete-income-source.service';
import { DeactivateIncomeSourceHttpController } from './commands/deactivate-income-source/deactivate-income-source.http.controller';
import { DeactivateIncomeSourceService } from './commands/deactivate-income-source/deactivate-income-source.service';
import { ActivateIncomeSourceHttpController } from './commands/activate-income-source/activate-income-source.http.controller';
import { ActivateIncomeSourceService } from './commands/activate-income-source/activate-income-source.service';
import { ReceiveIncomeHttpController } from './commands/receive-income/receive-income.http.controller';
import { ReceiveIncomeService } from './commands/receive-income/receive-income.service';
import { DeleteReceivedIncomeHttpController } from './commands/delete-received-income/delete-received-income.http.controller';
import { DeleteReceivedIncomeService } from './commands/delete-received-income/delete-received-income.service';
import { FindIncomeSourcesHttpController } from './queries/find-income-sources/find-income-sources.http.controller';
import { FindIncomeSourcesQueryHandler } from './queries/find-income-sources/find-income-sources.query-handler';

const httpControllers = [
  CreateIncomeSourceHttpController,
  UpdateIncomeSourceHttpController,
  DeleteIncomeSourceHttpController,
  DeactivateIncomeSourceHttpController,
  ActivateIncomeSourceHttpController,
  ReceiveIncomeHttpController,
  DeleteReceivedIncomeHttpController,
  FindIncomeSourcesHttpController,
];

const commandHandlers: Provider[] = [
  CreateIncomeSourceService,
  UpdateIncomeSourceService,
  DeleteIncomeSourceService,
  DeactivateIncomeSourceService,
  ActivateIncomeSourceService,
  ReceiveIncomeService,
  DeleteReceivedIncomeService,
];

const queryHandlers: Provider[] = [FindIncomeSourcesQueryHandler];

const mappers: Provider[] = [IncomeSourceMapper];

const repositories: Provider[] = [
  { provide: INCOME_SOURCE_REPOSITORY, useClass: IncomeSourceRepository },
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
export class IncomeSourceModule {}
