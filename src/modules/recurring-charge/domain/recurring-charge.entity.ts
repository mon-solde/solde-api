import { AggregateRoot, AggregateID } from '@libs/ddd';
import { randomUUID } from 'crypto';
import {
  CreateRecurringChargeProps,
  RecurringChargeProps,
  UpdateRecurringChargeProps,
} from './recurring-charge.types';

export class RecurringChargeEntity extends AggregateRoot<RecurringChargeProps> {
  protected readonly _id: AggregateID;

  static create(props: CreateRecurringChargeProps): RecurringChargeEntity {
    const id = randomUUID();
    const { appliesToCurrentMonth, ...chargeProps } = props;
    return new RecurringChargeEntity({
      id,
      props: {
        ...chargeProps,
        isActive: true,
        appliesToCreationMonth: appliesToCurrentMonth,
        currentVersionId: randomUUID(),
      },
    });
  }

  get isActive(): boolean {
    return this.props.isActive;
  }

  // The current month keeps the values it started with.
  update(props: UpdateRecurringChargeProps): void {
    this.startNewVersion({
      name: props.name,
      amount: props.amount,
      type: props.type,
      dueDay: props.dueDay,
      appliesToCreationMonth: false,
    });
  }

  deactivate(appliesToCurrentMonth: boolean): void {
    this.startNewVersion({
      isActive: false,
      appliesToCreationMonth: appliesToCurrentMonth,
    });
  }

  activate(appliesToCurrentMonth: boolean): void {
    this.startNewVersion({
      isActive: true,
      appliesToCreationMonth: appliesToCurrentMonth,
    });
  }

  isOwnedBy(userId: string): boolean {
    return this.props.userId === userId;
  }

  validate(): void {}

  // Past months are computed from the older versions, so a change never
  // overwrites the current one.
  private startNewVersion(changes: Partial<RecurringChargeProps>): void {
    Object.assign(this.props, changes, { currentVersionId: randomUUID() });
  }
}
