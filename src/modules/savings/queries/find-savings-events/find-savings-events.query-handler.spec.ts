import {
  SavingsEngine,
  SavingsHistoryItem,
} from '../../savings-engine.service';
import {
  FindSavingsHistoryQuery,
  FindSavingsHistoryQueryHandler,
} from './find-savings-events.query-handler';

function item(overrides: Partial<SavingsHistoryItem>): SavingsHistoryItem {
  return {
    id: 'item',
    kind: 'ADDITION',
    source: 'BANK',
    amount: 90000,
    details: { type: 'MANUAL', label: 'Bonus' },
    isSettled: true,
    date: new Date('2026-12-28'),
    createdAt: new Date('2026-12-28'),
    ...overrides,
  };
}

const history = [
  item({ id: 'bonus' }),
  item({
    id: 'transfer',
    kind: 'TRANSFER',
    source: 'CASH',
    amount: 10000,
    details: { type: 'TRANSFER', from: 'CASH', to: 'BANK' },
  }),
];

async function find(filters: Partial<FindSavingsHistoryQuery>) {
  const engine = { getHistory: async () => history };
  const result = await new FindSavingsHistoryQueryHandler(
    engine as unknown as SavingsEngine,
  ).execute(new FindSavingsHistoryQuery({ userId: 'user', ...filters }));
  const { data, balances } = result.unwrap();
  return { ids: data.map(({ id }) => id).sort(), balances };
}

describe('FindSavingsHistoryQueryHandler', () => {
  it.each<[string, Partial<FindSavingsHistoryQuery>, string[]]>([
    ['the account it left', { source: 'CASH' }, ['transfer']],
    ['the account it reached', { source: 'BANK' }, ['bonus', 'transfer']],
    ['its kind', { kind: 'TRANSFER' }, ['transfer']],
    ['the start of its name', { search: 'Trans' }, ['transfer']],
    ['the additions, without it', { kind: 'ADDITION' }, ['bonus']],
    ['the withdrawals, without it', { kind: 'WITHDRAWAL' }, []],
  ])('filters a transfer by %s', async (_, filters, expected) => {
    // Act
    const { ids } = await find(filters);

    // Assert
    expect(ids).toEqual(expected);
  });

  it('only counts the filtered account, both sides of a transfer otherwise', async () => {
    // Act
    const bank = await find({ source: 'BANK' });
    const all = await find({});

    // Assert
    expect(bank.balances).toMatchObject({ bank: 100000, cash: 0 });
    expect(all.balances).toMatchObject({
      bank: 100000,
      cash: -10000,
      total: 90000,
    });
  });
});
