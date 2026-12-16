import { Logger, Module, Provider } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { SavingsModule } from '@modules/savings/savings.module';
import { ContactModule } from '@modules/contact/contact.module';
import { DEBT_REPOSITORY } from './debt.di-tokens';
import { DebtRepository } from './database/debt.repository';
import { DebtMapper } from './debt.mapper';
import { CreateLentDebtHttpController } from './commands/create-debt/create-lent-debt.http.controller';
import { CreateBorrowedDebtHttpController } from './commands/create-debt/create-borrowed-debt.http.controller';
import { CreateDebtService } from './commands/create-debt/create-debt.service';
import { DeleteDebtHttpController } from './commands/delete-debt/delete-debt.http.controller';
import { DeleteDebtService } from './commands/delete-debt/delete-debt.service';
import { AddRepaymentHttpController } from './commands/add-repayment/add-repayment.http.controller';
import { AddRepaymentService } from './commands/add-repayment/add-repayment.service';
import { DeleteRepaymentHttpController } from './commands/delete-repayment/delete-repayment.http.controller';
import { DeleteRepaymentService } from './commands/delete-repayment/delete-repayment.service';
import { HandoverDebtHttpController } from './commands/handover-debt/handover-debt.http.controller';
import { HandoverDebtService } from './commands/handover-debt/handover-debt.service';
import { DepositRepaymentHttpController } from './commands/deposit-repayment/deposit-repayment.http.controller';
import { DepositRepaymentService } from './commands/deposit-repayment/deposit-repayment.service';
import { FindDebtsHttpController } from './queries/find-debts/find-debts.http.controller';
import { FindDebtsQueryHandler } from './queries/find-debts/find-debts.query-handler';
import { SetDebtSettledHttpController } from './commands/set-debt-settled/set-debt-settled.http.controller';
import { SetDebtSettledService } from './commands/set-debt-settled/set-debt-settled.service';
import { SetDebtForgivenHttpController } from './commands/set-debt-forgiven/set-debt-forgiven.http.controller';
import { SetDebtForgivenService } from './commands/set-debt-forgiven/set-debt-forgiven.service';
import { CreateSoldVehicleDebtsService } from './commands/create-sold-vehicle-debts/create-sold-vehicle-debts.service';
import { CreateExpenseDebtsService } from './commands/create-expense-debts/create-expense-debts.service';
import { DeleteDebtsByIdsService } from './commands/delete-debts-by-ids/delete-debts-by-ids.service';

const httpControllers = [
  CreateLentDebtHttpController,
  CreateBorrowedDebtHttpController,
  DeleteDebtHttpController,
  AddRepaymentHttpController,
  DeleteRepaymentHttpController,
  HandoverDebtHttpController,
  DepositRepaymentHttpController,
  FindDebtsHttpController,
  SetDebtSettledHttpController,
  SetDebtForgivenHttpController,
];

// CreateSoldVehicleDebtsCommand/CreateExpenseDebtsCommand/
// DeleteDebtsByIdsCommand have no controller of their own — dispatched
// internally by the vehicle module.
const commandHandlers: Provider[] = [
  CreateDebtService,
  DeleteDebtService,
  AddRepaymentService,
  DeleteRepaymentService,
  HandoverDebtService,
  DepositRepaymentService,
  SetDebtSettledService,
  SetDebtForgivenService,
  CreateSoldVehicleDebtsService,
  CreateExpenseDebtsService,
  DeleteDebtsByIdsService,
];

const queryHandlers: Provider[] = [FindDebtsQueryHandler];

const mappers: Provider[] = [DebtMapper];

const repositories: Provider[] = [
  { provide: DEBT_REPOSITORY, useClass: DebtRepository },
];

@Module({
  imports: [CqrsModule, SavingsModule, ContactModule],
  controllers: [...httpControllers],
  providers: [
    Logger,
    ...repositories,
    ...commandHandlers,
    ...queryHandlers,
    ...mappers,
  ],
})
export class DebtModule {}
