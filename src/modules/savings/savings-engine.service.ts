import { Injectable } from '@nestjs/common';
import { PrismaService } from '@libs/db/prisma.service';
import {
  buildProfitShareBeneficiaries,
  computeInvestedByResponsibleParty,
  computeProfitShares,
  sumAmounts,
} from '@modules/vehicle/domain/profit-sharing';
import { chargesForMonth } from '@modules/monthly-budget/domain/charges-for-month';
import { incomesForMonth } from '@modules/monthly-budget/domain/incomes-for-month';
import { savingsForMonth } from '@modules/monthly-budget/domain/savings-for-month';
import {
  SavingsEntryDetails,
  SavingsHistoryKind,
  SavingsMovementKind,
  SavingsSource,
} from './domain/savings-event.types';

export interface SavingsHistoryItem {
  id: string;
  kind: SavingsHistoryKind;
  // TRANSFER: the account the money left.
  source: SavingsSource;
  amount: number;
  details: SavingsEntryDetails;
  date: Date;
  // WITHDRAWAL: false = taken out of savings but not yet spent.
  // ADDITION: false = received but not yet deposited into savings.
  // TRANSFER: false = left one account, not arrived on the other yet.
  isSettled: boolean;
  // Same-day entries (e.g. a loan and its same-day repayment) can't be
  // ordered by `date` alone, since it only carries day precision — this
  // breaks the tie with the record's real creation instant, so a repayment
  // never sorts before the loan it belongs to.
  createdAt: Date;
  note?: string;
}

export interface SavingsBalances {
  bank: number;
  cash: number;
  total: number;
  // Money physically on the user right now: taken out of savings and not yet
  // spent, plus received and not yet deposited. Never part of bank/cash.
  inPocket: number;
}

// Pulled out of getBalances so callers that already have a history array
// (e.g. a paginated query that filtered it) can derive balances without
// paying for a second run of getHistory's queries.
// `account` limits the balances to one account.
export function computeBalances(
  history: readonly SavingsHistoryItem[],
  account?: SavingsSource,
): SavingsBalances {
  const balances = { BANK: 0, CASH: 0 };
  let inPocket = 0;
  const move = (source: SavingsSource, amount: number) => {
    if (!account || source === account) balances[source] += amount;
  };
  for (const { kind, source, amount, details, isSettled } of history) {
    // A withdrawal or a transfer leaves savings the moment it's taken out:
    // until it's handed over or has arrived, it's money in the pocket. An
    // addition only lands in savings once deposited; until then it's in the
    // pocket too.
    if (!isSettled) inPocket += amount;

    if (kind !== 'ADDITION') move(source, -amount);
    else if (isSettled) move(source, amount);

    if (details.type === 'TRANSFER' && isSettled) move(details.to, amount);
  }
  const { BANK: bank, CASH: cash } = balances;
  return { bank, cash, total: bank + cash, inPocket };
}

// Cette page répond à une seule question : combien d'argent qui
// m'appartient vraiment puis-je dépenser maintenant ? L'argent emprunté
// (dettes BORROWER) ne compte jamais, même pendant qu'il est sur le
// compte — son remboursement est exclu aussi, puisque les deux
// s'annulent et n'ont jamais représenté de la vraie épargne. L'argent
// prêté (dettes LENDER) compte des deux côtés, parce que cet argent
// quitte vraiment ma poche et y revient vraiment.
//
// Architecture note — why getHistory() isn't a SQL view:
//
// The savings list merges 8 heterogeneous Prisma sources (lent debts,
// repayments, monthly savings, manual events, charge withdrawals, transfers,
// vehicle expenses, vehicle sales) into one common shape. Unlike this app's other paginated domains
// (debts, vehicles, recurring charges, contacts), there's no single table to
// query — pagination/sorting/filtering happen in memory, on the already-
// merged array (see find-savings-events.query-handler.ts), instead of via
// native Prisma `take`/`skip`.
//
// A SQL view (`CREATE VIEW`, readable by Prisma as a read-only table) would
// in theory allow fully native DB-side pagination. Considered and shelved
// for now, for two reasons:
//
// 1. Six of the eight sources are plain projections (a direct `UNION ALL`,
//    no issue). Monthly savings are computed from the versions of the charges
//    and incomes (@modules/monthly-budget/domain/savings-for-month.ts).
//    Vehicle sales aren't a projection either: the amount that goes to
//    the owner depends on computeInvestedByResponsibleParty +
//    computeProfitShares (@modules/vehicle/domain/profit-sharing.ts), a
//    split that's proportional on profit and equal on a deficit. Rewriting
//    that in SQL duplicates the rule in a second language with no automatic
//    guard against drift — and it has already changed more than once during
//    this app's development, so it isn't a frozen rule to begin with.
//
// 2. To avoid that duplication, the owner's share could instead be frozen
//    once — at declare-sale.service.ts, which already runs this exact
//    computation to create the settlement debts for the other beneficiaries
//    (type SOLD_VEHICLE) — then simply read by the view. But persisting
//    *only* the owner's share (e.g. a nullable field on SoldVehicle) is
//    asymmetric and reads oddly in the schema: every other beneficiary's
//    share is already represented via those Debt rows, the owner's isn't. A
//    clean version would need a symmetric settlement table (one row per
//    beneficiary, owner included), replacing this mixed Debt/implicit
//    mechanism — a real undertaking (migration + backfill of existing
//    sales + declare-sale.service.ts rewrite), worth triggering only if
//    data volume ever justifies it. At the current scale (a few thousand
//    rows at most for a single user), the cost of recomputing in memory on
//    every request is on the order of a millisecond — comfortably fine.
@Injectable()
export class SavingsEngine {
  constructor(private readonly prisma: PrismaService) {}

  async getBalances(userId: string): Promise<SavingsBalances> {
    return computeBalances(await this.getHistory(userId));
  }

  async getHistory(userId: string): Promise<SavingsHistoryItem[]> {
    const [
      lentDebts,
      lenderRepayments,
      charges,
      incomeSources,
      manualEvents,
      chargeWithdrawals,
      transfers,
      vehicleExpenses,
      vehicleSales,
    ] = await Promise.all([
      this.prisma.debt.findMany({
        where: {
          ownerId: userId,
          role: 'LENDER',
          type: 'MANUAL',
          manualDebt: {
            OR: [{ bankAmount: { gt: 0 } }, { cashAmount: { gt: 0 } }],
          },
        },
        select: {
          id: true,
          date: true,
          createdAt: true,
          contact: { select: { user: { select: { firstName: true } } } },
          manualDebt: {
            select: { bankAmount: true, cashAmount: true, isSettled: true },
          },
        },
      }),
      this.prisma.repayment.findMany({
        where: { debt: { ownerId: userId, role: 'LENDER' } },
        select: {
          id: true,
          amount: true,
          source: true,
          note: true,
          isSettled: true,
          date: true,
          createdAt: true,
          debt: {
            select: {
              type: true,
              contact: { select: { user: { select: { firstName: true } } } },
              soldVehicleDebt: {
                select: {
                  soldVehicle: {
                    select: { vehicle: { select: { name: true } } },
                  },
                },
              },
            },
          },
        },
      }),
      // Deleted charges and sources included: they still count in the past.
      this.prisma.recurringCharge.findMany({
        where: { userId },
        include: { history: true },
      }),
      this.prisma.incomeSource.findMany({
        where: { userId },
        include: { history: true, received: true },
      }),
      this.prisma.manualSavingsEvent.findMany({
        where: { userId },
        select: {
          id: true,
          kind: true,
          source: true,
          amount: true,
          label: true,
          isSettled: true,
          date: true,
          createdAt: true,
        },
      }),
      this.prisma.chargeWithdrawal.findMany({
        where: { recurringCharge: { userId } },
        select: {
          id: true,
          source: true,
          amount: true,
          note: true,
          isSettled: true,
          date: true,
          createdAt: true,
          recurringCharge: {
            select: {
              id: true,
              // Only the current version, for the name.
              history: {
                orderBy: { createdAt: 'desc' },
                take: 1,
                select: { name: true },
              },
            },
          },
        },
      }),
      this.prisma.savingsTransfer.findMany({ where: { userId } }),
      this.prisma.expensePayer.findMany({
        where: { payerId: userId },
        select: {
          amount: true,
          source: true,
          isSettled: true,
          expense: {
            select: {
              label: true,
              date: true,
              createdAt: true,
              vehicle: { select: { name: true } },
            },
          },
        },
      }),
      // The account owner is never a VehicleParticipant row (only contacts
      // are) — vehicles they cashed the sale of are found directly via
      // Vehicle.ownerId instead.
      this.prisma.vehicle.findMany({
        where: {
          ownerId: userId,
          soldVehicle: { cashierId: userId },
        },
        select: {
          id: true,
          name: true,
          soldVehicle: {
            select: {
              soldAt: true,
              salePrice: true,
              bankAmount: true,
              cashAmount: true,
              isSettled: true,
              createdAt: true,
            },
          },
          participants: { select: { contactId: true, profitShare: true } },
          expenses: {
            select: {
              payers: {
                select: {
                  payerId: true,
                  imputedToId: true,
                  amount: true,
                  isSettled: true,
                },
              },
            },
          },
        },
      }),
    ]);

    const items: SavingsHistoryItem[] = [];

    for (const debt of lentDebts) {
      const details: SavingsEntryDetails = {
        type: 'DEBT',
        contactName: debt.contact.user.firstName,
      };
      const bankAmount = debt.manualDebt?.bankAmount ?? 0;
      const cashAmount = debt.manualDebt?.cashAmount ?? 0;
      const isSettled = debt.manualDebt?.isSettled ?? true;
      if (bankAmount > 0)
        items.push({
          id: `${debt.id}-bank`,
          kind: 'WITHDRAWAL',
          source: 'BANK',
          amount: bankAmount,
          details,
          isSettled,
          date: debt.date,
          createdAt: debt.createdAt,
        });
      if (cashAmount > 0)
        items.push({
          id: `${debt.id}-cash`,
          kind: 'WITHDRAWAL',
          source: 'CASH',
          amount: cashAmount,
          details,
          isSettled,
          date: debt.date,
          createdAt: debt.createdAt,
        });
    }

    for (const r of lenderRepayments) {
      const details: SavingsEntryDetails = {
        type: 'REPAYMENT',
        contactName: r.debt.contact.user.firstName,
        vehicleName: r.debt.soldVehicleDebt?.soldVehicle.vehicle.name,
      };
      items.push({
        id: r.id,
        kind: 'ADDITION',
        source: r.source as SavingsSource,
        amount: r.amount,
        details,
        note: r.note ?? undefined,
        isSettled: r.isSettled,
        date: r.date,
        createdAt: r.createdAt,
      });
    }

    const receivedMonths = new Map(
      incomeSources
        .flatMap((source) => source.received)
        .map(({ year, month }) => [`${year}-${month}`, { year, month }]),
    );
    for (const [key, budgetMonth] of receivedMonths) {
      const savings = savingsForMonth(
        incomesForMonth(incomeSources, budgetMonth),
        chargesForMonth(charges, budgetMonth),
      );
      for (const saving of savings) {
        items.push({
          id: `budget-${key}-${saving.incomeSourceId}`,
          kind: 'ADDITION',
          source: 'BANK',
          amount: saving.amount,
          details: {
            type: 'BUDGET',
            ...budgetMonth,
            incomeNames: saving.incomeNames,
          },
          isSettled: true,
          date: saving.date,
          createdAt: saving.date,
        });
      }
    }

    for (const event of manualEvents) {
      items.push({
        id: event.id,
        kind: event.kind as SavingsMovementKind,
        source: event.source as SavingsSource,
        amount: event.amount,
        details: { type: 'MANUAL', label: event.label },
        isSettled: event.isSettled,
        date: event.date,
        createdAt: event.createdAt,
      });
    }

    for (const withdrawal of chargeWithdrawals) {
      items.push({
        id: withdrawal.id,
        kind: 'WITHDRAWAL',
        source: withdrawal.source as SavingsSource,
        amount: withdrawal.amount,
        details: {
          type: 'CHARGE',
          recurringChargeId: withdrawal.recurringCharge.id,
          chargeName: withdrawal.recurringCharge.history[0].name,
          label: withdrawal.note ?? undefined,
        },
        isSettled: withdrawal.isSettled,
        date: withdrawal.date,
        createdAt: withdrawal.createdAt,
      });
    }

    for (const transfer of transfers) {
      const from = transfer.from as SavingsSource;
      items.push({
        id: transfer.id,
        kind: 'TRANSFER',
        source: from,
        amount: transfer.amount,
        details: {
          type: 'TRANSFER',
          from,
          to: from === 'BANK' ? 'CASH' : 'BANK',
          label: transfer.note ?? undefined,
        },
        isSettled: transfer.isSettled,
        date: transfer.date,
        createdAt: transfer.createdAt,
      });
    }

    for (const payer of vehicleExpenses) {
      items.push({
        id: `vehicle-expense-${
          payer.expense.label
        }-${payer.expense.date.getTime()}`,
        kind: 'WITHDRAWAL',
        source: payer.source as SavingsSource,
        amount: payer.amount,
        details: {
          type: 'VEHICLE_EXPENSE',
          expenseLabel: payer.expense.label,
          vehicleName: payer.expense.vehicle.name,
        },
        isSettled: payer.isSettled,
        date: payer.expense.date,
        createdAt: payer.expense.createdAt,
      });
    }

    for (const vehicle of vehicleSales) {
      if (!vehicle.soldVehicle) continue;

      const bankAmount = vehicle.soldVehicle.bankAmount ?? 0;
      const cashAmount = vehicle.soldVehicle.cashAmount ?? 0;
      const salePrice = vehicle.soldVehicle.salePrice;

      // The full sale proceeds aren't all the owner's — a co-owned vehicle's
      // sale still owes the other beneficiaries their share (settled via the
      // SOLD_VEHICLE debts created in DeclareSaleService). Only the owner's
      // own share (mise + their part of the profit/deficit) is genuinely
      // theirs to add to savings, computed with the exact same rule used for
      // that settlement.
      // An unsettled payment hasn't actually been paid out yet, so it isn't
      // part of what anyone invested — same rule as the vehicle's own totals.
      const payments = vehicle.expenses
        .flatMap((e) => e.payers)
        .filter((p) => p.isSettled);
      const totalExpensesAmount = sumAmounts(payments);
      const profit = salePrice - totalExpensesAmount;
      const investedByUser = computeInvestedByResponsibleParty(payments);
      const beneficiaries = buildProfitShareBeneficiaries(
        userId,
        vehicle.participants.map((p) => ({
          id: p.contactId,
          profitShare: Number(p.profitShare),
        })),
      );
      const profitShareById = computeProfitShares(profit, beneficiaries);
      const ownerInvested = investedByUser.get(userId) ?? 0;
      const ownerShareAmount =
        ownerInvested + (profitShareById.get(userId) ?? 0);

      if (ownerShareAmount <= 0) continue;

      // Which pool the sale proceeds physically landed in is only
      // unambiguous when it's a single pool — a split across both doesn't
      // say which euros are the owner's share vs a co-owner's, so it
      // defaults to bank (correctable by hand via a manual savings movement
      // once the actual payout to the co-owner is known).
      const ownerSource: SavingsSource =
        cashAmount > 0 && bankAmount === 0 ? 'CASH' : 'BANK';

      items.push({
        id: `vehicle-sale-${vehicle.id}`,
        kind: 'ADDITION',
        source: ownerSource,
        amount: ownerShareAmount,
        details: { type: 'VEHICLE_SALE', vehicleName: vehicle.name },
        isSettled: vehicle.soldVehicle.isSettled,
        date: vehicle.soldVehicle.soldAt,
        createdAt: vehicle.soldVehicle.createdAt,
      });
    }

    // Most recent first throughout, consistently — `date` only carries day
    // precision, so same-day entries fall back to `createdAt` (also most
    // recent first) instead of leaving the tie to whatever order the
    // queries above happened to run in.
    return items.sort(
      (a, b) =>
        b.date.getTime() - a.date.getTime() ||
        b.createdAt.getTime() - a.createdAt.getTime(),
    );
  }
}
