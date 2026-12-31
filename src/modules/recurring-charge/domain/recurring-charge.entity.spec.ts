import { RecurringChargeEntity } from './recurring-charge.entity';

function netflix(appliesToCurrentMonth: boolean) {
  return RecurringChargeEntity.create({
    userId: 'owner',
    name: 'Netflix',
    amount: 3000,
    type: 'AUTOMATIC',
    dueDay: 15,
    appliesToCurrentMonth,
  });
}

describe('RecurringChargeEntity versions', () => {
  it('starts active and remembers whether it counts this month', () => {
    // Act
    const ticked = netflix(true).getProps();
    const unticked = netflix(false).getProps();

    // Assert
    expect(ticked).toMatchObject({
      isActive: true,
      appliesToCreationMonth: true,
    });
    expect(unticked).toMatchObject({
      isActive: true,
      appliesToCreationMonth: false,
    });
  });

  it('starts a new version from the next month when edited', () => {
    // Arrange
    const charge = netflix(true);
    const firstVersionId = charge.getProps().currentVersionId;

    // Act
    charge.update({ name: 'Netflix 4K', amount: 3500, type: 'MANUAL' });

    // Assert
    const props = charge.getProps();
    expect(props).toMatchObject({
      name: 'Netflix 4K',
      amount: 3500,
      type: 'MANUAL',
      isActive: true,
      appliesToCreationMonth: false,
    });
    expect(props.dueDay).toBeUndefined();
    expect(props.currentVersionId).not.toBe(firstVersionId);
  });

  it('stays paused when edited while paused', () => {
    // Arrange
    const charge = netflix(true);
    charge.deactivate(false);

    // Act
    charge.update({ name: 'Netflix', amount: 3500, type: 'MANUAL' });

    // Assert
    expect(charge.isActive).toBe(false);
  });

  it.each([true, false])(
    'pauses in a new version that keeps the price (box: %s)',
    (appliesToCurrentMonth) => {
      // Arrange
      const charge = netflix(true);
      const firstVersionId = charge.getProps().currentVersionId;

      // Act
      charge.deactivate(appliesToCurrentMonth);

      // Assert
      const props = charge.getProps();
      expect(props).toMatchObject({
        name: 'Netflix',
        amount: 3000,
        type: 'AUTOMATIC',
        dueDay: 15,
        isActive: false,
        appliesToCreationMonth: appliesToCurrentMonth,
      });
      expect(props.currentVersionId).not.toBe(firstVersionId);
    },
  );

  it.each([true, false])(
    'resumes in a new version that keeps the price (box: %s)',
    (appliesToCurrentMonth) => {
      // Arrange
      const charge = netflix(true);
      charge.deactivate(false);
      const pausedVersionId = charge.getProps().currentVersionId;

      // Act
      charge.activate(appliesToCurrentMonth);

      // Assert
      const props = charge.getProps();
      expect(props).toMatchObject({
        amount: 3000,
        isActive: true,
        appliesToCreationMonth: appliesToCurrentMonth,
      });
      expect(props.currentVersionId).not.toBe(pausedVersionId);
    },
  );
});
