-- AlterTable
ALTER TABLE "expense_payers" ADD COLUMN     "isSettled" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "manual_debts" ADD COLUMN     "isSettled" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "manual_savings_events" ADD COLUMN     "isSettled" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "monthly_budget_savings_withdrawals" ADD COLUMN     "isSettled" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "repayments" ADD COLUMN     "isSettled" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "sold_vehicles" ADD COLUMN     "isSettled" BOOLEAN NOT NULL DEFAULT false;

-- Backfill: every row that exists before this feature predates the
-- "in transit" state, so it was already paid / deposited. The column default
-- stays false for rows created from now on; no WHERE on purpose, since at
-- this point every row is by definition pre-existing.
UPDATE "expense_payers" SET "isSettled" = true;
UPDATE "manual_debts" SET "isSettled" = true;
UPDATE "manual_savings_events" SET "isSettled" = true;
UPDATE "monthly_budget_savings_withdrawals" SET "isSettled" = true;
UPDATE "repayments" SET "isSettled" = true;
UPDATE "sold_vehicles" SET "isSettled" = true;
