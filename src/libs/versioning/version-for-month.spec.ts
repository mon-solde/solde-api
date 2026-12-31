import { versionForMonth } from './version-for-month';

const AUGUST = { year: 2026, month: 8 };
const SEPTEMBER = { year: 2026, month: 9 };
const OCTOBER = { year: 2026, month: 10 };
const NOVEMBER = { year: 2026, month: 11 };
const DECEMBER = { year: 2026, month: 12 };
const NEXT_JANUARY = { year: 2027, month: 1 };

// The "apply to current month" box.
const FROM_THIS_MONTH = true;
const FROM_NEXT_MONTH = false;

// Dates carry the Paris offset: +02:00 in summer, +01:00 in winter.
function activeVersion(
  createdAt: string,
  amount: number,
  appliesToCreationMonth: boolean,
) {
  return {
    createdAt: new Date(createdAt),
    amount,
    isActive: true,
    appliesToCreationMonth,
  };
}

function pausedVersion(
  createdAt: string,
  amount: number,
  appliesToCreationMonth: boolean,
) {
  return {
    ...activeVersion(createdAt, amount, appliesToCreationMonth),
    isActive: false,
  };
}

describe('versionForMonth', () => {
  describe('creation', () => {
    it('counts a version created before the month', () => {
      // Arrange
      const versions = [
        activeVersion('2026-08-20T10:00:00+02:00', 3000, FROM_NEXT_MONTH),
      ];

      // Act
      const version = versionForMonth(versions, SEPTEMBER);

      // Assert
      expect(version?.amount).toBe(3000);
    });

    it('counts from the next month when the box is unticked', () => {
      // Arrange
      const versions = [
        activeVersion('2026-09-18T10:00:00+02:00', 3000, FROM_NEXT_MONTH),
      ];

      // Act
      const september = versionForMonth(versions, SEPTEMBER);
      const october = versionForMonth(versions, OCTOBER);

      // Assert
      expect(september).toBeUndefined();
      expect(october?.amount).toBe(3000);
    });

    it('counts from the month it was created when the box is ticked', () => {
      // Arrange
      const versions = [
        activeVersion('2026-09-18T10:00:00+02:00', 3000, FROM_THIS_MONTH),
      ];

      // Act
      const august = versionForMonth(versions, AUGUST);
      const september = versionForMonth(versions, SEPTEMBER);

      // Assert
      expect(august).toBeUndefined();
      expect(september?.amount).toBe(3000);
    });

    it('starts the next year when created in December with the box unticked', () => {
      // Arrange
      const versions = [
        activeVersion('2026-12-20T10:00:00+01:00', 3000, FROM_NEXT_MONTH),
      ];

      // Act
      const december = versionForMonth(versions, DECEMBER);
      const january = versionForMonth(versions, NEXT_JANUARY);

      // Assert
      expect(december).toBeUndefined();
      expect(january?.amount).toBe(3000);
    });

    it('keeps counting years later when nothing changed', () => {
      // Arrange
      const versions = [
        activeVersion('2026-08-20T10:00:00+02:00', 3000, FROM_THIS_MONTH),
      ];

      // Act
      const version = versionForMonth(versions, { year: 2030, month: 3 });

      // Assert
      expect(version?.amount).toBe(3000);
    });

    it('counts nothing without any version', () => {
      // Arrange
      const versions: ReturnType<typeof activeVersion>[] = [];

      // Act
      const version = versionForMonth(versions, SEPTEMBER);

      // Assert
      expect(version).toBeUndefined();
    });
  });

  describe('price change', () => {
    it('uses the last version created before the month, not the current one', () => {
      // Arrange
      const versions = [
        activeVersion('2026-07-10T10:00:00+02:00', 3000, FROM_THIS_MONTH),
        activeVersion('2026-08-29T10:00:00+02:00', 3500, FROM_NEXT_MONTH),
        activeVersion('2026-09-23T10:00:00+02:00', 4000, FROM_NEXT_MONTH),
      ];

      // Act
      const version = versionForMonth(versions, SEPTEMBER);

      // Assert
      expect(version?.amount).toBe(3500);
    });

    it('does not depend on the order of the versions', () => {
      // Arrange
      const versions = [
        activeVersion('2026-08-29T10:00:00+02:00', 3500, FROM_NEXT_MONTH),
        activeVersion('2026-09-23T10:00:00+02:00', 4000, FROM_NEXT_MONTH),
        activeVersion('2026-07-10T10:00:00+02:00', 3000, FROM_THIS_MONTH),
      ];

      // Act
      const version = versionForMonth(versions, SEPTEMBER);

      // Assert
      expect(version?.amount).toBe(3500);
    });

    it('keeps the first price for the month of creation', () => {
      // Arrange
      const versions = [
        activeVersion('2026-09-18T10:00:00+02:00', 3000, FROM_THIS_MONTH),
        activeVersion('2026-09-25T10:00:00+02:00', 3500, FROM_NEXT_MONTH),
      ];

      // Act
      const september = versionForMonth(versions, SEPTEMBER);
      const october = versionForMonth(versions, OCTOBER);

      // Assert
      expect(september?.amount).toBe(3000);
      expect(october?.amount).toBe(3500);
    });

    it('uses the last of several changes made in the same month', () => {
      // Arrange
      const versions = [
        activeVersion('2026-08-20T10:00:00+02:00', 3000, FROM_THIS_MONTH),
        activeVersion('2026-09-05T10:00:00+02:00', 3500, FROM_NEXT_MONTH),
        activeVersion('2026-09-25T10:00:00+02:00', 4000, FROM_NEXT_MONTH),
      ];

      // Act
      const september = versionForMonth(versions, SEPTEMBER);
      const october = versionForMonth(versions, OCTOBER);

      // Assert
      expect(september?.amount).toBe(3000);
      expect(october?.amount).toBe(4000);
    });

    it('leaves the given versions untouched', () => {
      // Arrange
      const recent = activeVersion(
        '2026-08-29T10:00:00+02:00',
        3500,
        FROM_NEXT_MONTH,
      );
      const old = activeVersion(
        '2026-07-10T10:00:00+02:00',
        3000,
        FROM_THIS_MONTH,
      );
      const versions = [recent, old];

      // Act
      versionForMonth(versions, SEPTEMBER);

      // Assert
      expect(versions).toEqual([recent, old]);
    });
  });

  describe('pause and resume', () => {
    it('still counts the month of the pause, not the next ones', () => {
      // Arrange
      const versions = [
        activeVersion('2026-08-20T10:00:00+02:00', 3000, FROM_THIS_MONTH),
        pausedVersion('2026-10-10T10:00:00+02:00', 3000, FROM_NEXT_MONTH),
      ];

      // Act
      const october = versionForMonth(versions, OCTOBER);
      const november = versionForMonth(versions, NOVEMBER);

      // Assert
      expect(october?.amount).toBe(3000);
      expect(november).toBeUndefined();
    });

    it('stops at once when paused with the box ticked', () => {
      // Arrange
      const versions = [
        activeVersion('2026-08-20T10:00:00+02:00', 3000, FROM_THIS_MONTH),
        pausedVersion('2026-09-05T10:00:00+02:00', 3000, FROM_THIS_MONTH),
      ];

      // Act
      const august = versionForMonth(versions, AUGUST);
      const september = versionForMonth(versions, SEPTEMBER);

      // Assert
      expect(august?.amount).toBe(3000);
      expect(september).toBeUndefined();
    });

    it('never counts when created then paused in the same month, box ticked', () => {
      // Arrange
      const versions = [
        activeVersion('2026-09-18T10:00:00+02:00', 3000, FROM_THIS_MONTH),
        pausedVersion('2026-09-20T10:00:00+02:00', 3000, FROM_THIS_MONTH),
      ];

      // Act
      const september = versionForMonth(versions, SEPTEMBER);
      const october = versionForMonth(versions, OCTOBER);

      // Assert
      expect(september).toBeUndefined();
      expect(october).toBeUndefined();
    });

    it('counts again from the month it is resumed when the box is ticked', () => {
      // Arrange
      const versions = [
        activeVersion('2026-08-20T10:00:00+02:00', 3000, FROM_THIS_MONTH),
        pausedVersion('2026-10-10T10:00:00+02:00', 3000, FROM_NEXT_MONTH),
        activeVersion('2026-12-05T10:00:00+01:00', 3000, FROM_THIS_MONTH),
      ];

      // Act
      const november = versionForMonth(versions, NOVEMBER);
      const december = versionForMonth(versions, DECEMBER);

      // Assert
      expect(november).toBeUndefined();
      expect(december?.amount).toBe(3000);
    });

    it('counts again from the next month when resumed with the box unticked', () => {
      // Arrange
      const versions = [
        activeVersion('2026-08-20T10:00:00+02:00', 3000, FROM_THIS_MONTH),
        pausedVersion('2026-10-10T10:00:00+02:00', 3000, FROM_NEXT_MONTH),
        activeVersion('2026-12-05T10:00:00+01:00', 3000, FROM_NEXT_MONTH),
      ];

      // Act
      const december = versionForMonth(versions, DECEMBER);
      const january = versionForMonth(versions, NEXT_JANUARY);

      // Assert
      expect(december).toBeUndefined();
      expect(january?.amount).toBe(3000);
    });

    it('skips no month when paused and resumed within the same one', () => {
      // Arrange
      const versions = [
        activeVersion('2026-08-20T10:00:00+02:00', 3000, FROM_THIS_MONTH),
        pausedVersion('2026-10-10T10:00:00+02:00', 3000, FROM_NEXT_MONTH),
        activeVersion('2026-10-20T10:00:00+02:00', 3000, FROM_THIS_MONTH),
      ];

      // Act
      const october = versionForMonth(versions, OCTOBER);
      const november = versionForMonth(versions, NOVEMBER);

      // Assert
      expect(october?.amount).toBe(3000);
      expect(november?.amount).toBe(3000);
    });
  });

  // The database stores UTC: around midnight, that is still the day before.
  describe('month boundaries in Paris time', () => {
    const FIRST_VERSION = activeVersion(
      '2026-07-10T10:00:00+02:00',
      3000,
      FROM_THIS_MONTH,
    );

    it.each([
      ['the last second of August', '2026-08-31T23:59:59+02:00', 3500],
      ['midnight sharp on September 1st', '2026-09-01T00:00:00+02:00', 3000],
      [
        'half past midnight on September 1st',
        '2026-09-01T00:30:00+02:00',
        3000,
      ],
    ])('handles a price changed at %s', (_moment, changedAt, expected) => {
      // Arrange
      const versions = [
        FIRST_VERSION,
        activeVersion(changedAt, 3500, FROM_NEXT_MONTH),
      ];

      // Act
      const version = versionForMonth(versions, SEPTEMBER);

      // Assert
      expect(version?.amount).toBe(expected);
    });

    it.each([
      ['the last second of November', '2026-11-30T23:59:59+01:00', 3500],
      ['half past midnight on December 1st', '2026-12-01T00:30:00+01:00', 3000],
    ])('follows winter time for %s', (_moment, changedAt, expected) => {
      // Arrange
      const versions = [
        FIRST_VERSION,
        activeVersion(changedAt, 3500, FROM_NEXT_MONTH),
      ];

      // Act
      const version = versionForMonth(versions, DECEMBER);

      // Assert
      expect(version?.amount).toBe(expected);
    });

    it('starts in January, not December, when created just after New Year', () => {
      // Arrange
      const versions = [
        activeVersion('2027-01-01T00:30:00+01:00', 3000, FROM_THIS_MONTH),
      ];

      // Act
      const december = versionForMonth(versions, DECEMBER);
      const january = versionForMonth(versions, NEXT_JANUARY);

      // Assert
      expect(december).toBeUndefined();
      expect(january?.amount).toBe(3000);
    });
  });
});
