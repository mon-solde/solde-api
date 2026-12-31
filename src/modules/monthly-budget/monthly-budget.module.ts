import { Logger, Module, Provider } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { SavingsModule } from '@modules/savings/savings.module';
import { MonthlyBudgetMapper } from './monthly-budget.mapper';
import { FindMonthlyBudgetsHttpController } from './queries/find-monthly-budgets/find-monthly-budgets.http.controller';
import { FindMonthlyBudgetsQueryHandler } from './queries/find-monthly-budgets/find-monthly-budgets.query-handler';
import { FindMonthlyBudgetHttpController } from './queries/find-monthly-budget/find-monthly-budget.http.controller';
import { FindMonthlyBudgetQueryHandler } from './queries/find-monthly-budget/find-monthly-budget.query-handler';

const httpControllers = [
  FindMonthlyBudgetsHttpController,
  FindMonthlyBudgetHttpController,
];

const queryHandlers: Provider[] = [
  FindMonthlyBudgetsQueryHandler,
  FindMonthlyBudgetQueryHandler,
];

const mappers: Provider[] = [MonthlyBudgetMapper];

@Module({
  imports: [CqrsModule, SavingsModule],
  controllers: [...httpControllers],
  providers: [Logger, ...queryHandlers, ...mappers],
})
export class MonthlyBudgetModule {}
