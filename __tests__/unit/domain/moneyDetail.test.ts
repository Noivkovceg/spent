/** One thing paid for, or one category, over the last months. */
import {
  dayOfPayment,
  detailMonths,
  detailReach,
  moneyDetail,
  perMonth,
  rowsOfSubject,
} from '../../../src/domain/moneyDetail';
import {moneyPeriods, type MoneyRows, type PaidRow} from '../../../src/domain/moneyReport';

const paid = (date: string, title: string, amount: number, more: Partial<PaidRow> = {}): PaidRow => ({
  id: date + title,
  title,
  amount,
  categoryId: 'transport',
  date,
  recurring: false,
  timeEntryId: null,
  ...more,
});
const TODAY = '2026-11-30';
const months = moneyPeriods('2026-11', 1, TODAY);
const taxis: MoneyRows = {
  payments: [
    paid('2026-10-05T09:00:00', 'Taxi home', 50),
    paid('2026-11-02T09:00:00', 'Taxi home', 30, {timeEntryId: 'work'}),
    paid('2026-11-09T09:00:00', 'taxi home', 30, {timeEntryId: 'work'}),
    paid('2026-11-16T09:00:00', 'Taxi to the market', 10, {timeEntryId: 'ride'}),
    paid('2026-11-23T09:00:00', 'Taxi', 14, {timeEntryId: 'gone'}),
    paid('2026-11-23T10:00:00', 'Bus', 2),
  ],
  refunds: [{title: 'Taxi', amount: 4, categoryId: 'transport', date: '2026-11-24T09:00:00'}],
};
const titles = new Map([
  ['work', {title: 'Work', categoryId: 'job'}],
  ['ride', {title: 'Taxi', categoryId: null}],
]);

it('looks at six months, and reads the one before them to set the first beside', () => {
  expect(detailMonths('2026-11', 1, TODAY).map(({yearMonth}) => yearMonth)).toEqual([
    '2026-06',
    '2026-07',
    '2026-08',
    '2026-09',
    '2026-10',
    '2026-11',
  ]);
  expect(detailReach('2026-11', 1)).toEqual({start: '2026-05-01', next: '2026-12-01'});
});

describe('a thing', () => {
  const subject = {of: 'thing', key: 'Taxi'} as const;
  const rows = rowsOfSubject(taxis, subject);
  const detail = moneyDetail(rows, subject, months, titles);

  it('covers every title that begins with it, and no other', () => {
    expect(rows.payments.map(({title}) => title)).not.toContain('Bus');
    expect(perMonth(rows, detailMonths('2026-11', 1, TODAY)).map(({spent}) => spent)).toEqual([0, 0, 0, 0, 50, 80]);
  });

  it('says how often, what one costs, and what one less a week would keep', () => {
    expect([detail.spent, detail.count, detail.each, detail.countBefore, detail.spentBefore]).toEqual([
      80, 4, 20, 1, 50,
    ]);
    expect(detail.oneLess).toBeCloseTo((20 * 30) / 7);
  });

  it('names its titles apart, the most money first', () => {
    expect(detail.parts.map(({count, spent}) => [count, spent])).toEqual([
      [2, 60],
      [1, 10],
      [1, 10],
    ]);
  });

  it('says what was going on, but not the ride itself or what is no longer there', () => {
    expect(detail.during).toEqual([{title: 'Work', count: 2}]);
  });

  it('lists the newest payment first', () => {
    expect(detail.payments.map(dayOfPayment)).toEqual(['2026-11-23', '2026-11-16', '2026-11-09', '2026-11-02']);
  });
});

it('a category has its things as parts, and nothing is said of one less', () => {
  const subject = {of: 'category', key: 'transport'} as const;
  const detail = moneyDetail(rowsOfSubject(taxis, subject), subject, months, titles);
  expect(detail.parts.map(({name, spent}) => [name, spent])).toEqual([
    ['Taxi', 80],
    ['Bus', 2],
  ]);
  expect(detail.oneLess).toBeNull();
});

it('a bill is nobody’s habit, and a month without it has no average', () => {
  const subject = {of: 'thing', key: 'Net'} as const;
  const rows = {
    payments: [3, 10, 17, 24].map(day => paid(`2026-11-${String(day).padStart(2, '0')}`, 'Net', 5, {recurring: true})),
    refunds: [],
  };
  expect(moneyDetail(rows, subject, months, titles).oneLess).toBeNull();
  expect(moneyDetail({payments: [], refunds: []}, subject, months, titles)).toMatchObject({
    each: null,
    parts: [],
    count: 0,
  });
});

describe('all the money, and parts of it', () => {
  it('is everything, or what was paid during something timed', () => {
    expect(rowsOfSubject(taxis, {of: 'all', key: ''})).toBe(taxis);
    const during = (of: 'during' | 'duringCategory', key: string): string[] =>
      rowsOfSubject(taxis, {of, key}, titles).payments.map(({title}) => title);
    expect(during('during', '*')).toEqual(['Taxi home', 'taxi home', 'Taxi to the market']);
    expect(during('during', 'work')).toEqual(['Taxi home', 'taxi home']);
    expect(during('duringCategory', 'job')).toEqual(['Taxi home', 'taxi home']);
    expect(during('duringCategory', '')).toEqual(['Taxi to the market']);
  });

  it('is cut down to a weekday or an hour, without bills and without what came back', () => {
    const rows: MoneyRows = {
      ...taxis,
      payments: [
        ...taxis.payments,
        paid('2026-11-02', 'Rent', 900, {recurring: true}),
        paid('2026-11-02', 'Bread', 5), // no time known
      ],
    };
    const cut = (weekday: number | null, hour: number | null) =>
      rowsOfSubject(rows, {of: 'all', key: ''}, titles, {weekday, hour});
    // Every payment here was made on a Monday.
    expect(cut(1, null).payments).toHaveLength(7);
    expect(cut(2, null).payments).toEqual([]);
    expect(cut(null, 10).payments.map(({title}) => title)).toEqual(['Bus']);
    expect(cut(1, null).refunds).toEqual([]);
  });
});
