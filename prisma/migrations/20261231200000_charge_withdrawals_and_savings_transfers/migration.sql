-- CreateTable
CREATE TABLE "charge_withdrawals" (
    "id" TEXT NOT NULL,
    "recurringChargeId" TEXT NOT NULL,
    "source" "SavingsSource" NOT NULL,
    "amount" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "isSettled" BOOLEAN NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "charge_withdrawals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "savings_transfers" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "from" "SavingsSource" NOT NULL,
    "amount" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "isSettled" BOOLEAN NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "savings_transfers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "charge_withdrawals_recurringChargeId_idx" ON "charge_withdrawals"("recurringChargeId");

-- CreateIndex
CREATE INDEX "savings_transfers_userId_idx" ON "savings_transfers"("userId");

-- AddForeignKey
ALTER TABLE "charge_withdrawals" ADD CONSTRAINT "charge_withdrawals_recurringChargeId_fkey" FOREIGN KEY ("recurringChargeId") REFERENCES "recurring_charges"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "savings_transfers" ADD CONSTRAINT "savings_transfers_userId_fkey" FOREIGN KEY ("userId") REFERENCES "accounts"("userId") ON DELETE CASCADE ON UPDATE CASCADE;


-- Written by hand: Prisma cannot express CHECK constraints in schema.prisma.
ALTER TABLE "charge_withdrawals" ADD CONSTRAINT "charge_withdrawals_amount_positive" CHECK ("amount" > 0);
ALTER TABLE "savings_transfers" ADD CONSTRAINT "savings_transfers_amount_positive" CHECK ("amount" > 0);
