-- CreateTable
CREATE TABLE "vehicle_tasks" (
    "id" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vehicle_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_task_completions" (
    "taskId" TEXT NOT NULL,
    "doneAt" TIMESTAMP(3) NOT NULL,
    "expenseId" TEXT,

    CONSTRAINT "vehicle_task_completions_pkey" PRIMARY KEY ("taskId")
);

-- CreateIndex
CREATE INDEX "vehicle_tasks_vehicleId_idx" ON "vehicle_tasks"("vehicleId");

-- CreateIndex
CREATE INDEX "vehicle_task_completions_expenseId_idx" ON "vehicle_task_completions"("expenseId");

-- AddForeignKey
ALTER TABLE "vehicle_tasks" ADD CONSTRAINT "vehicle_tasks_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_task_completions" ADD CONSTRAINT "vehicle_task_completions_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "vehicle_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_task_completions" ADD CONSTRAINT "vehicle_task_completions_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "expenses"("id") ON DELETE SET NULL ON UPDATE CASCADE;
