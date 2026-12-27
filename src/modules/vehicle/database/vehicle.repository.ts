import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { None, Option, Some } from 'oxide.ts';
import { PrismaService } from '@libs/db/prisma.service';
import { PrismaRepositoryBase } from '@libs/db/prisma-repository.base';
import { PrismaErrorCode } from '@libs/db/prisma-error.codes';
import { ConflictException } from '@libs/exceptions';
import { VehicleEntity } from '../domain/vehicle.entity';
import { VehicleMapper } from '../vehicle.mapper';
import {
  InsertExpenseParams,
  InsertTaskParams,
  InsertVehicleEventParams,
  UpdateExpenseParams,
  UpdateTaskParams,
  UpdateVehicleEventParams,
  VehicleRepositoryPort,
} from './vehicle.repository.port';

export type VehicleParticipantRecord = {
  vehicleId: string;
  contactId: string;
  profitShare: any; // Prisma Decimal
};

export type SoldVehicleRecord = {
  id: string;
  salePrice: number;
  soldAt: Date;
  cashierId: string;
  bankAmount?: number | null;
  cashAmount?: number | null;
  isSettled: boolean;
};

export type VehicleModel = {
  id: string;
  ownerId: string;
  name: string;
  purchaseDate: Date;
  purchasePrice: number;
  createdAt: Date;
  updatedAt: Date;
  participants: VehicleParticipantRecord[];
  soldVehicle: SoldVehicleRecord | null;
};

@Injectable()
export class VehicleRepository
  extends PrismaRepositoryBase<VehicleEntity, VehicleModel>
  implements VehicleRepositoryPort
{
  protected modelName = 'vehicle';

  constructor(
    prisma: PrismaService,
    mapper: VehicleMapper,
    eventEmitter: EventEmitter2,
  ) {
    super(prisma, mapper, eventEmitter, new Logger(VehicleRepository.name));
  }

  // Override to handle nested participants creation
  async insert(entity: VehicleEntity | VehicleEntity[]): Promise<void> {
    const entities = Array.isArray(entity) ? entity : [entity];
    entities.forEach((e) => e.validate());

    for (const e of entities) {
      const record = this.mapper.toPersistence(e);
      try {
        await this.client.vehicle.create({
          data: {
            id: record.id,
            ownerId: record.ownerId,
            name: record.name,
            purchaseDate: record.purchaseDate,
            purchasePrice: record.purchasePrice,
            createdAt: record.createdAt,
            updatedAt: record.updatedAt,
            participants: {
              create: record.participants.map((p) => ({
                contactId: p.contactId,
                profitShare: p.profitShare,
              })),
            },
          },
        });
      } catch (error: any) {
        if (error.code === PrismaErrorCode.UniqueConstraintViolation) {
          throw new ConflictException('Record already exists', error);
        }
        throw error;
      }
      await e.publishEvents(this.logger, this.eventEmitter);
    }
  }

  async findOneById(id: string): Promise<Option<VehicleEntity>> {
    const result = await this.client.vehicle.findUnique({
      where: { id },
      include: { participants: true, soldVehicle: true },
    });
    return result ? Some(this.mapper.toDomain(result as any)) : None;
  }

  // A single statement doesn't need $transaction([...]) to be atomic — and
  // that form can't be nested inside an ambient transaction anyway (see
  // updateExpense below), since a Prisma.TransactionClient has no
  // $transaction method of its own.
  async save(entity: VehicleEntity): Promise<void> {
    const props = entity.getProps();
    if (!props.soldVehicle) return;
    await this.client.soldVehicle.create({
      data: {
        id: props.soldVehicle.id,
        vehicleId: entity.id,
        salePrice: props.soldVehicle.salePrice,
        soldAt: props.soldVehicle.soldAt,
        cashierId: props.soldVehicle.cashierId,
        bankAmount: props.soldVehicle.bankAmount ?? null,
        cashAmount: props.soldVehicle.cashAmount ?? null,
        isSettled: props.soldVehicle.isSettled,
      },
    });
  }

  async insertExpense(params: InsertExpenseParams): Promise<void> {
    await this.client.expense.create({
      data: {
        id: params.id,
        vehicleId: params.vehicleId,
        label: params.label,
        date: params.date,
        payers: {
          create: params.payers.map((p) => ({
            payerId: p.payerId,
            amount: p.amount,
            source: p.source,
            isSettled: p.isSettled,
            imputedToId: p.imputedToId ?? null,
          })),
        },
      },
    });
  }

  async findExpenseDebts(
    expenseId: string,
  ): Promise<{ debtId: string; hasRepayments: boolean }[]> {
    const rows = await this.client.expenseDebt.findMany({
      where: { expenseId },
      include: { debt: { select: { repayments: { select: { id: true } } } } },
    });
    return rows.map((r) => ({
      debtId: r.debtId,
      hasRepayments: r.debt.repayments.length > 0,
    }));
  }

  async deleteExpense(vehicleId: string, expenseId: string): Promise<boolean> {
    const expense = await this.client.expense.findFirst({
      where: { id: expenseId, vehicleId },
    });
    if (!expense) return false;
    await this.client.expense.delete({ where: { id: expenseId } });
    return true;
  }

  async updateExpense(
    vehicleId: string,
    expenseId: string,
    params: UpdateExpenseParams,
  ): Promise<boolean> {
    const expense = await this.client.expense.findFirst({
      where: { id: expenseId, vehicleId },
    });
    if (!expense) return false;

    // Sequential, not $transaction([...]) — this needs to nest inside the
    // ambient transaction the caller starts (see save() above), and a
    // Prisma.TransactionClient can't itself call $transaction.
    await this.client.expensePayer.deleteMany({ where: { expenseId } });
    await this.client.expense.update({
      where: { id: expenseId },
      data: {
        label: params.label,
        date: params.date,
        payers: {
          create: params.payers.map((p) => ({
            payerId: p.payerId,
            amount: p.amount,
            source: p.source,
            isSettled: p.isSettled,
            imputedToId: p.imputedToId ?? null,
          })),
        },
      },
    });

    return true;
  }

  async findExpensePayments(
    vehicleId: string,
  ): Promise<
    Array<{ payerId: string; imputedToId: string | null; amount: number }>
  > {
    return this.client.expensePayer.findMany({
      where: { expense: { vehicleId } },
      select: { payerId: true, imputedToId: true, amount: true },
    });
  }

  async settleOwnerPayments(
    vehicleId: string,
    expenseId: string,
    ownerId: string,
  ): Promise<Array<{
    amount: number;
    imputedToId: string | null;
    date: Date;
  }> | null> {
    const expense = await this.client.expense.findFirst({
      where: { id: expenseId, vehicleId },
      select: { date: true },
    });
    if (!expense) return null;

    const pending = await this.client.expensePayer.findMany({
      where: { expenseId, payerId: ownerId, isSettled: false },
      select: { id: true, amount: true, imputedToId: true },
    });
    await this.client.expensePayer.updateMany({
      where: { id: { in: pending.map((p: { id: string }) => p.id) } },
      data: { isSettled: true },
    });
    return pending.map((p: { amount: number; imputedToId: string | null }) => ({
      amount: p.amount,
      imputedToId: p.imputedToId,
      date: expense.date,
    }));
  }

  async hasUnsettledExpensePayments(vehicleId: string): Promise<boolean> {
    const count = await this.client.expensePayer.count({
      where: { expense: { vehicleId }, isSettled: false },
    });
    return count > 0;
  }

  async markSaleDeposited(vehicleId: string): Promise<void> {
    await this.client.soldVehicle.update({
      where: { vehicleId },
      data: { isSettled: true },
    });
  }

  async insertVehicleEvent(params: InsertVehicleEventParams): Promise<void> {
    await this.client.vehicleEvent.create({
      data: {
        id: params.id,
        vehicleId: params.vehicleId,
        note: params.note,
      },
    });
  }

  async updateVehicleEvent(
    vehicleId: string,
    eventId: string,
    data: UpdateVehicleEventParams,
  ): Promise<boolean> {
    const event = await this.client.vehicleEvent.findFirst({
      where: { id: eventId, vehicleId },
    });
    if (!event) return false;
    await this.client.vehicleEvent.update({
      where: { id: eventId },
      data,
    });
    return true;
  }

  async deleteVehicleEvent(
    vehicleId: string,
    eventId: string,
  ): Promise<boolean> {
    const event = await this.client.vehicleEvent.findFirst({
      where: { id: eventId, vehicleId },
    });
    if (!event) return false;
    await this.client.vehicleEvent.delete({ where: { id: eventId } });
    return true;
  }

  async insertTask(params: InsertTaskParams): Promise<void> {
    await this.client.vehicleTask.create({ data: params });
  }

  async updateTask(
    vehicleId: string,
    taskId: string,
    data: UpdateTaskParams,
  ): Promise<boolean> {
    const { count } = await this.client.vehicleTask.updateMany({
      where: { id: taskId, vehicleId },
      data,
    });
    return count > 0;
  }

  async deleteTask(vehicleId: string, taskId: string): Promise<boolean> {
    const { count } = await this.client.vehicleTask.deleteMany({
      where: { id: taskId, vehicleId },
    });
    return count > 0;
  }

  async completeTask(
    vehicleId: string,
    taskId: string,
    doneAt: Date,
  ): Promise<boolean> {
    if ((await this.findTasks(vehicleId, [taskId])).length === 0) return false;
    await this.client.vehicleTaskCompletion.upsert({
      where: { taskId },
      create: { taskId, doneAt },
      update: {},
    });
    return true;
  }

  async reopenTask(vehicleId: string, taskId: string): Promise<boolean> {
    if ((await this.findTasks(vehicleId, [taskId])).length === 0) return false;
    await this.client.vehicleTaskCompletion.deleteMany({ where: { taskId } });
    return true;
  }

  async findTasks(
    vehicleId: string,
    taskIds: string[],
  ): Promise<Array<{ id: string; expenseId: string | null }>> {
    const tasks = await this.client.vehicleTask.findMany({
      where: { id: { in: taskIds }, vehicleId },
      select: { id: true, completion: { select: { expenseId: true } } },
    });
    return tasks.map(
      (t: { id: string; completion: { expenseId: string | null } | null }) => ({
        id: t.id,
        expenseId: t.completion?.expenseId ?? null,
      }),
    );
  }

  async linkTasksToExpense(
    taskIds: string[],
    expenseId: string,
    doneAt: Date,
  ): Promise<void> {
    // Sequential: a transaction client runs on a single connection.
    for (const taskId of taskIds) {
      await this.client.vehicleTaskCompletion.upsert({
        where: { taskId },
        create: { taskId, doneAt, expenseId },
        update: { expenseId },
      });
    }
  }

  async updateParticipantShares(
    vehicleId: string,
    participants: Array<{ contactId: string; profitShare: number }>,
  ): Promise<void> {
    await this.client.$transaction(
      participants.map((p) =>
        this.client.vehicleParticipant.update({
          where: { vehicleId_contactId: { vehicleId, contactId: p.contactId } },
          data: { profitShare: p.profitShare },
        }),
      ),
    );
  }
}
