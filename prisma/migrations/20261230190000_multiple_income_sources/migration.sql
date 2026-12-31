/*
  Hand-edited. A month is no longer a stored copy of the charges: it is
  computed from their versions (see src/libs/versioning/version-for-month.ts).
  This migration only adds and backfills, nothing is dropped:

  1. Every charge version gets the date and the "apply to current month" box
     that make the computed months match the stored ones. Only dates change,
     never an amount. A stopped charge gets a paused version.
  2. The salaries already entered become one "Salaire" income source.
  3. Savings of a month become computed (received - charges). Where that differs
     from what was entered by hand, a manual "Équilibrage" movement keeps the
     savings exactly as they were.
  4. If a single month differs from its stored copy, everything is rolled back.
*/

-- AlterTable
ALTER TABLE "recurring_charge_histories" ADD COLUMN     "appliesToCreationMonth" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "recurring_charges" ADD COLUMN     "deletedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "income_sources" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "userId" TEXT NOT NULL,

    CONSTRAINT "income_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "income_source_histories" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "appliesToCreationMonth" BOOLEAN NOT NULL DEFAULT false,
    "expectedDay" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "incomeSourceId" TEXT NOT NULL,

    CONSTRAINT "income_source_histories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "received_incomes" (
    "incomeSourceId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "amount" INTEGER NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "received_incomes_pkey" PRIMARY KEY ("incomeSourceId","year","month")
);

-- AddForeignKey
ALTER TABLE "income_sources" ADD CONSTRAINT "income_sources_userId_fkey" FOREIGN KEY ("userId") REFERENCES "accounts"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "income_source_histories" ADD CONSTRAINT "income_source_histories_incomeSourceId_fkey" FOREIGN KEY ("incomeSourceId") REFERENCES "income_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "received_incomes" ADD CONSTRAINT "received_incomes_incomeSourceId_fkey" FOREIGN KEY ("incomeSourceId") REFERENCES "income_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Months are compared as a single number: year * 12 + month - 1.
-- Dates are stored in UTC, but a month starts at midnight in Paris.
CREATE FUNCTION pg_temp.month_of(ts TIMESTAMP) RETURNS INTEGER LANGUAGE sql AS $$
  SELECT (EXTRACT(YEAR FROM p) * 12 + EXTRACT(MONTH FROM p) - 1)::INTEGER
  FROM (SELECT ts AT TIME ZONE 'UTC' AT TIME ZONE 'Europe/Paris' AS p) paris;
$$;

CREATE FUNCTION pg_temp.day_in(month_index INTEGER, day INTEGER) RETURNS TIMESTAMP LANGUAGE sql AS $$
  SELECT make_timestamp(month_index / 12, month_index % 12 + 1, day, 12, 0, 0);
$$;

-- The stored months: which version each one used.
CREATE TEMP TABLE stored_line AS
SELECT b."userId", b."year" * 12 + b."month" - 1 AS month_index, l."recurringChargeHistoryId" AS version_id
FROM "monthly_recurring_charges" l
JOIN "monthly_budgets" b ON b."id" = l."budgetId";

-- Backfill: a deleted charge left its versions without a parent. The ones a
-- month still uses get back a charge, marked as deleted and stopped after the
-- last month that used it.
CREATE TEMP TABLE orphan AS
SELECT h."id" AS version_id, gen_random_uuid()::TEXT AS charge_id, h."createdAt" AS created_at,
       MIN(s."userId") AS user_id, MAX(s.month_index) AS last_month
FROM "recurring_charge_histories" h
JOIN stored_line s ON s.version_id = h."id"
WHERE h."recurringChargeId" IS NULL
GROUP BY h."id";

INSERT INTO "recurring_charges" ("id", "createdAt", "updatedAt", "userId", "inactiveAt", "deletedAt")
SELECT charge_id, created_at, CURRENT_TIMESTAMP, user_id,
       -- Never before the version itself, unless the version is about to be
       -- moved back in time below.
       CASE WHEN last_month < pg_temp.month_of(created_at) THEN pg_temp.day_in(last_month, 28)
            ELSE GREATEST(pg_temp.day_in(last_month, 28), created_at + INTERVAL '1 second') END,
       CURRENT_TIMESTAMP
FROM orphan;

UPDATE "recurring_charge_histories" h SET "recurringChargeId" = o.charge_id
FROM orphan o WHERE o.version_id = h."id";

-- Backfill: dates, boxes and pauses of every charge.
DO $$
DECLARE
  charge RECORD;
  version RECORD;
  starts_at TIMESTAMP;
  next_starts_at TIMESTAMP;
BEGIN
  FOR charge IN SELECT * FROM "recurring_charges" LOOP
    next_starts_at := NULL;

    -- From the newest to the oldest, so that moving a version back in time
    -- also moves the ones before it.
    FOR version IN
      SELECT h."id", h."createdAt",
             ROW_NUMBER() OVER (ORDER BY h."createdAt", h."id") = 1 AS is_first,
             (SELECT MIN(s.month_index) FROM stored_line s WHERE s.version_id = h."id") AS first_month
      FROM "recurring_charge_histories" h
      WHERE h."recurringChargeId" = charge."id"
      ORDER BY h."createdAt" DESC, h."id" DESC
    LOOP
      starts_at := version."createdAt";
      IF version.is_first THEN
        starts_at := LEAST(starts_at, charge."createdAt");
      END IF;
      IF version.first_month < pg_temp.month_of(starts_at) THEN
        starts_at := pg_temp.day_in(version.first_month, 1);
      END IF;
      IF starts_at >= next_starts_at THEN
        starts_at := next_starts_at - INTERVAL '1 second';
      END IF;

      -- A month that was not opened yet would have used the current version.
      UPDATE "recurring_charge_histories" SET
        "createdAt" = starts_at,
        "appliesToCreationMonth" =
          EXISTS (SELECT 1 FROM stored_line s
                  WHERE s.version_id = version."id" AND s.month_index = pg_temp.month_of(starts_at))
          OR NOT EXISTS (SELECT 1 FROM "monthly_budgets" b
                         WHERE b."userId" = charge."userId"
                           AND b."year" * 12 + b."month" - 1 = pg_temp.month_of(starts_at))
      WHERE "id" = version."id";
      next_starts_at := starts_at;
    END LOOP;

    IF charge."inactiveAt" IS NOT NULL THEN
      -- Edited while stopped: still stopped.
      UPDATE "recurring_charge_histories" SET "isActive" = false
      WHERE "recurringChargeId" = charge."id" AND "createdAt" > charge."inactiveAt";

      INSERT INTO "recurring_charge_histories"
        ("id", "name", "amount", "type", "dueDay", "recurringChargeId", "createdAt", "isActive", "appliesToCreationMonth")
      SELECT gen_random_uuid()::TEXT, h."name", h."amount", h."type", h."dueDay", charge."id", charge."inactiveAt", false,
             NOT EXISTS (SELECT 1 FROM stored_line s
                         JOIN "recurring_charge_histories" used ON used."id" = s.version_id
                         WHERE used."recurringChargeId" = charge."id"
                           AND s.month_index = pg_temp.month_of(charge."inactiveAt"))
      FROM "recurring_charge_histories" h
      WHERE h."recurringChargeId" = charge."id" AND h."createdAt" <= charge."inactiveAt"
      ORDER BY h."createdAt" DESC
      LIMIT 1;
    END IF;
  END LOOP;
END $$;

-- Backfill: one "Salaire" source per user, from the salaries already entered.
-- Its usual amount is the most frequent one, the latest if there is a tie.
CREATE TEMP TABLE salary AS
SELECT "userId" AS user_id, gen_random_uuid()::TEXT AS source_id,
       MIN("year" * 12 + "month" - 1) AS first_month
FROM "monthly_budgets" WHERE "receivedSalary" > 0
GROUP BY "userId";

INSERT INTO "income_sources" ("id", "createdAt", "updatedAt", "userId")
SELECT source_id, pg_temp.day_in(first_month, 1), CURRENT_TIMESTAMP, user_id FROM salary;

INSERT INTO "income_source_histories" ("id", "name", "amount", "appliesToCreationMonth", "createdAt", "incomeSourceId")
SELECT gen_random_uuid()::TEXT, 'Salaire',
       (SELECT b."receivedSalary" FROM "monthly_budgets" b
        WHERE b."userId" = s.user_id AND b."receivedSalary" > 0
        GROUP BY b."receivedSalary"
        ORDER BY COUNT(*) DESC, MAX(b."year" * 12 + b."month") DESC LIMIT 1),
       true, pg_temp.day_in(s.first_month, 1), s.source_id
FROM salary s;

-- The real reception date was never stored. The closest one is the day the
-- savings of the month were put aside, then the day the month was opened, or
-- the 1st when it was opened outside of that month.
CREATE TEMP TABLE month_savings AS
SELECT b."id" AS budget_id, b."userId" AS user_id, b."year", b."month", b."receivedSalary" AS salary,
       b."createdAt" AS created_at,
       COALESCE(
         (SELECT MIN(w."date") FROM "monthly_budget_savings_withdrawals" w WHERE w."budgetId" = b."id"),
         CASE WHEN pg_temp.month_of(b."createdAt") = b."year" * 12 + b."month" - 1
              THEN b."createdAt" ELSE pg_temp.day_in(b."year" * 12 + b."month" - 1, 1) END
       ) AS received_at,
       (SELECT COALESCE(SUM(w."amount"), 0) FROM "monthly_budget_savings_withdrawals" w
        WHERE w."budgetId" = b."id" AND w."source" = 'BANK' AND w."isSettled") AS entered,
       GREATEST(b."receivedSalary" - (
         SELECT COALESCE(SUM(h."amount"), 0) FROM "monthly_recurring_charges" l
         JOIN "recurring_charge_histories" h ON h."id" = l."recurringChargeHistoryId"
         WHERE l."budgetId" = b."id"), 0) AS computed
FROM "monthly_budgets" b;

INSERT INTO "received_incomes" ("incomeSourceId", "year", "month", "amount", "receivedAt", "createdAt", "updatedAt")
SELECT s.source_id, m."year", m."month", m.salary, m.received_at, m.created_at, CURRENT_TIMESTAMP
FROM month_savings m
JOIN salary s ON s.user_id = m.user_id
WHERE m.salary > 0;

INSERT INTO "manual_savings_events"
  ("id", "userId", "kind", "source", "amount", "label", "date", "isSettled", "createdAt", "updatedAt")
SELECT gen_random_uuid()::TEXT, user_id,
       (CASE WHEN entered > computed THEN 'ADDITION' ELSE 'WITHDRAWAL' END)::"SavingsMovementKind", 'BANK',
       ABS(entered - computed), 'Équilibrage (' || LPAD("month"::TEXT, 2, '0') || '/' || "year" || ')',
       received_at, true, received_at, CURRENT_TIMESTAMP
FROM month_savings
WHERE entered <> computed;

-- Computed savings always go to the bank and are always deposited: the
-- withdrawals that were not become manual movements.
INSERT INTO "manual_savings_events"
  ("id", "userId", "kind", "source", "amount", "label", "date", "isSettled", "createdAt", "updatedAt")
SELECT w."id", m.user_id, 'ADDITION', w."source", w."amount",
       'Épargne (' || LPAD(m."month"::TEXT, 2, '0') || '/' || m."year" || ')',
       w."date", w."isSettled", w."createdAt", CURRENT_TIMESTAMP
FROM "monthly_budget_savings_withdrawals" w
JOIN month_savings m ON m.budget_id = w."budgetId"
WHERE w."source" <> 'BANK' OR NOT w."isSettled";

-- Safety net: compute every stored month again and compare.
DO $$
DECLARE
  wrong_months TEXT;
BEGIN
  WITH month AS (
    SELECT "userId", "year" * 12 + "month" - 1 AS month_index FROM "monthly_budgets"
  ), latest AS (
    SELECT DISTINCT ON (m."userId", m.month_index, c."id")
           m."userId", m.month_index, c."id" AS charge_id, h.*
    FROM month m
    JOIN "recurring_charges" c ON c."userId" = m."userId"
    JOIN "recurring_charge_histories" h ON h."recurringChargeId" = c."id"
    WHERE pg_temp.month_of(h."createdAt") < m.month_index
       OR (h."appliesToCreationMonth" AND pg_temp.month_of(h."createdAt") = m.month_index)
    ORDER BY m."userId", m.month_index, c."id", h."createdAt" DESC
  ), computed AS (
    SELECT "userId", month_index, charge_id, "name", "amount", "type", "dueDay" FROM latest WHERE "isActive"
  ), stored AS (
    SELECT s."userId", s.month_index, h."recurringChargeId" AS charge_id, h."name", h."amount", h."type", h."dueDay"
    FROM stored_line s JOIN "recurring_charge_histories" h ON h."id" = s.version_id
  ), difference AS (
    (SELECT * FROM computed EXCEPT ALL SELECT * FROM stored)
    UNION ALL
    (SELECT * FROM stored EXCEPT ALL SELECT * FROM computed)
  )
  SELECT string_agg(DISTINCT (month_index / 12) || '-' || (month_index % 12 + 1), ', ')
  INTO wrong_months FROM difference;

  IF wrong_months IS NOT NULL THEN
    RAISE EXCEPTION 'Computed charges differ from the stored months: %', wrong_months;
  END IF;
END $$;

DROP TABLE stored_line, orphan, salary, month_savings;
