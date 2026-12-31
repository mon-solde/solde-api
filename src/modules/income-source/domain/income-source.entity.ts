import { AggregateRoot, AggregateID } from '@libs/ddd';
import { ArgumentOutOfRangeException } from '@libs/exceptions';
import { randomUUID } from 'crypto';
import {
  CreateIncomeSourceProps,
  IncomeSourceProps,
  UpdateIncomeSourceProps,
} from './income-source.types';

export class IncomeSourceEntity extends AggregateRoot<IncomeSourceProps> {
  protected readonly _id: AggregateID;

  static create(props: CreateIncomeSourceProps): IncomeSourceEntity {
    const id = randomUUID();
    const { appliesToCurrentMonth, ...sourceProps } = props;
    return new IncomeSourceEntity({
      id,
      props: {
        ...sourceProps,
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
  update(props: UpdateIncomeSourceProps): void {
    this.startNewVersion({
      name: props.name,
      amount: props.amount,
      expectedDay: props.expectedDay,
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

  validate(): void {
    if (this.props.amount <= 0) {
      throw new ArgumentOutOfRangeException(
        'Income source amount must be greater than 0',
      );
    }
  }

  // Past months are computed from the older versions, so a change never
  // overwrites the current one.
  private startNewVersion(changes: Partial<IncomeSourceProps>): void {
    Object.assign(this.props, changes, { currentVersionId: randomUUID() });
  }
}
