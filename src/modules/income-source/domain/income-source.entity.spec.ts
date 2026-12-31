import { RequestContextService } from '@libs/application/context/AppRequestContext';
import { IncomeSourceEntity } from './income-source.entity';

function salary(appliesToCurrentMonth: boolean) {
  return IncomeSourceEntity.create({
    userId: 'owner',
    name: 'Salary',
    amount: 3000,
    expectedDay: 15,
    appliesToCurrentMonth,
  });
}

describe('IncomeSourceEntity versions', () => {
  // Errors read the id of the current HTTP request, which a unit test
  // doesn't have.
  beforeAll(() => {
    jest
      .spyOn(RequestContextService, 'getContext')
      .mockReturnValue({ requestId: 'test' } as never);
  });

  it('starts active and remembers whether it counts this month', () => {
    // Act
    const ticked = salary(true).getProps();
    const unticked = salary(false).getProps();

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
    const source = salary(true);
    const firstVersionId = source.getProps().currentVersionId;

    // Act
    source.update({ name: 'Main job', amount: 3500 });

    // Assert
    const props = source.getProps();
    expect(props).toMatchObject({
      name: 'Main job',
      amount: 3500,
      isActive: true,
      appliesToCreationMonth: false,
    });
    expect(props.expectedDay).toBeUndefined();
    expect(props.currentVersionId).not.toBe(firstVersionId);
  });

  it('stays paused when edited while paused', () => {
    // Arrange
    const source = salary(true);
    source.deactivate(false);

    // Act
    source.update({ name: 'Salary', amount: 3500 });

    // Assert
    expect(source.isActive).toBe(false);
  });

  it.each([true, false])(
    'pauses in a new version that keeps the price (box: %s)',
    (appliesToCurrentMonth) => {
      // Arrange
      const source = salary(true);
      const firstVersionId = source.getProps().currentVersionId;

      // Act
      source.deactivate(appliesToCurrentMonth);

      // Assert
      const props = source.getProps();
      expect(props).toMatchObject({
        name: 'Salary',
        amount: 3000,
        expectedDay: 15,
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
      const source = salary(true);
      source.deactivate(false);
      const pausedVersionId = source.getProps().currentVersionId;

      // Act
      source.activate(appliesToCurrentMonth);

      // Assert
      const props = source.getProps();
      expect(props).toMatchObject({
        amount: 3000,
        isActive: true,
        appliesToCreationMonth: appliesToCurrentMonth,
      });
      expect(props.currentVersionId).not.toBe(pausedVersionId);
    },
  );

  it.each([0, -100])('refuses an amount of %s', (amount) => {
    // Arrange
    const source = salary(true);
    source.update({ name: 'Salary', amount });

    // Act
    const validate = () => source.validate();

    // Assert
    expect(validate).toThrow('Income source amount must be greater than 0');
  });
});
