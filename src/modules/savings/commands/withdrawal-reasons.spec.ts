import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { None, Some } from 'oxide.ts';
import { RequestContextService } from '@libs/application/context/AppRequestContext';
import { RecurringChargeRepositoryPort } from '@modules/recurring-charge/database/recurring-charge.repository.port';
import { RecurringChargeEntity } from '@modules/recurring-charge/domain/recurring-charge.entity';
import { ManualSavingsEventRepositoryPort } from '../database/savings-event.repository.port';
import { ManualSavingsEventEntity } from '../domain/savings-event.entity';
import { UnusableChargeError } from '../domain/savings-event.errors';
import { WithdrawalReason } from '../domain/savings-event.types';
import { CreateManualSavingsEventRequestDto } from './create-manual-event/create-manual-event.request.dto';
import {
  CreateManualSavingsEventCommand,
  CreateManualSavingsEventService,
} from './create-manual-event/create-manual-event.service';

function charge(overrides = {}) {
  return RecurringChargeEntity.create({
    userId: 'owner',
    name: 'Groceries',
    amount: 20000,
    type: 'MANUAL',
    appliesToCurrentMonth: true,
    ...overrides,
  });
}

function pausedCharge() {
  const paused = charge();
  paused.deactivate(false);
  return paused;
}

// Records what would be written, no database.
function repositories(usedCharge?: RecurringChargeEntity) {
  const written: any[] = [];
  const events = {
    transaction: (handler: () => Promise<unknown>) => handler(),
    insert: async (entity: ManualSavingsEventEntity) =>
      written.push(entity.getProps()),
  } as unknown as ManualSavingsEventRepositoryPort;
  const charges = {
    findOneById: async () => (usedCharge ? Some(usedCharge) : None),
  } as unknown as RecurringChargeRepositoryPort;
  return { events, charges, written };
}

const chargeReason: WithdrawalReason = {
  type: 'CHARGE',
  recurringChargeId: 'charge',
};

const withdrawal = {
  userId: 'owner',
  kind: 'WITHDRAWAL' as const,
  source: 'BANK' as const,
  amount: 3000,
  date: new Date('2026-12-28'),
  isSettled: true,
};

const unusableCharges: [string, RecurringChargeEntity | undefined][] = [
  ['unknown or deleted', undefined],
  ['of someone else', charge({ userId: 'other' })],
  ['automatic', charge({ type: 'AUTOMATIC' })],
  ['paused', pausedCharge()],
];

// The errors read the id of the current request.
beforeEach(() => {
  jest.spyOn(RequestContextService, 'getContext').mockReturnValue({
    requestId: 'test',
  } as ReturnType<typeof RequestContextService.getContext>);
});
afterEach(() => jest.restoreAllMocks());

describe('CreateManualSavingsEventService', () => {
  it.each<WithdrawalReason>([chargeReason, { type: 'TRANSFER' }])(
    'saves the reason of a withdrawal: $type',
    async (reason) => {
      // Arrange
      const { events, charges, written } = repositories(charge());

      // Act
      const result = await new CreateManualSavingsEventService(
        events,
        charges,
      ).execute(new CreateManualSavingsEventCommand({ ...withdrawal, reason }));

      // Assert
      expect(result.isOk()).toBe(true);
      expect(written).toEqual([
        expect.objectContaining({ kind: 'WITHDRAWAL', reason }),
      ]);
    },
  );

  it.each(unusableCharges)(
    'refuses a charge that is %s',
    async (_, usedCharge) => {
      // Arrange
      const { events, charges, written } = repositories(usedCharge);

      // Act
      const result = await new CreateManualSavingsEventService(
        events,
        charges,
      ).execute(
        new CreateManualSavingsEventCommand({
          ...withdrawal,
          reason: chargeReason,
        }),
      );

      // Assert
      expect(result.unwrapErr()).toBeInstanceOf(UnusableChargeError);
      expect(written).toEqual([]);
    },
  );

  it('never keeps a reason on an addition', async () => {
    // Arrange
    const { events, charges, written } = repositories();

    // Act
    await new CreateManualSavingsEventService(events, charges).execute(
      new CreateManualSavingsEventCommand({
        ...withdrawal,
        kind: 'ADDITION',
        label: 'Bonus',
        reason: { type: 'TRANSFER' },
      }),
    );

    // Assert
    expect(written[0].reason).toBeUndefined();
  });
});

describe('CreateManualSavingsEventRequestDto', () => {
  const body = {
    kind: 'WITHDRAWAL',
    source: 'BANK',
    amount: 3000,
    date: '2026-12-28',
    isSettled: true,
  };

  it.each([
    ['a withdrawal for a charge', { reason: chargeReason }, []],
    ['a transfer', { reason: { type: 'TRANSFER' } }, []],
    ['a withdrawal without a reason', {}, ['reason']],
    ['an unknown reason', { reason: { type: 'GIFT' } }, ['reason']],
    ['a charge without its id', { reason: { type: 'CHARGE' } }, ['reason']],
    ['an addition without a reason', { kind: 'ADDITION', label: 'Bonus' }, []],
    ['an addition without a label', { kind: 'ADDITION' }, ['label']],
  ])('checks %s', async (_, changes, invalidFields) => {
    // Act
    const errors = await validate(
      plainToInstance(CreateManualSavingsEventRequestDto, {
        ...body,
        ...changes,
      }),
    );

    // Assert
    expect(errors.map((error) => error.property)).toEqual(invalidFields);
  });
});
