import { Injectable } from '@nestjs/common';
import { MonthlyBudget } from './domain/monthly-budget';
import { MonthlyBudgetResponseDto } from './dtos/monthly-budget.response.dto';

// Only toResponse: a month is computed, it has no entity nor table.
@Injectable()
export class MonthlyBudgetMapper {
  toResponse(budget: MonthlyBudget): MonthlyBudgetResponseDto {
    return {
      year: budget.year,
      month: budget.month,
      receivedAmount: budget.receivedAmount,
      savedAmount: budget.savedAmount,
      takenBackAmount: budget.takenBackAmount ?? undefined,
      takenBack: budget.takenBack.map((t) => ({
        recurringChargeId: t.recurringChargeId ?? undefined,
        label: t.label ?? undefined,
        amount: t.amount,
      })),
      netSavedAmount: budget.netSavedAmount ?? undefined,
      recurringCharges: budget.recurringCharges.map((c) => ({
        id: c.id,
        recurringChargeId: c.recurringChargeId,
        label: c.label,
        amount: c.amount,
        type: c.type,
        dueDay: c.dueDay ?? undefined,
      })),
      incomes: budget.incomes.map((i) => ({
        incomeSourceId: i.incomeSourceId,
        label: i.label,
        expectedAmount: i.expectedAmount ?? undefined,
        expectedDay: i.expectedDay ?? undefined,
        receivedAmount: i.receivedAmount ?? undefined,
        receivedAt: i.receivedAt ?? undefined,
      })),
    };
  }
}
