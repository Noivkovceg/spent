/** What a month's spending was made of: the pace, what was paid for most, on which days and at what hours. */
import {
  moneyPeriods,
  moneyReport,
  momentOfPayment,
  paidByHour,
  paidFor,
  type MoneyRows,
  type PaidRow,
} from '../../../src/domain/moneyReport';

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
const rows: MoneyRows = {
  payments: [
    paid('2026-10-02T09:00:01', 'Taxi', 40),
    paid('2026-10-20T09:00:01', 'Taxi', 100),
    paid('2026-11-01T08:10:00', 'Taxi to the market', 30),
    paid('2026-11-03T08:20:00', 'taxi', 20, {categoryId: 'work'}),
    paid('2026-11-03T13:00:00', 'Lunch', 25, {categoryId: 'food'}),
    paid('2026-11-04T00:00:00', 'Rent', 900, {categoryId: 'home', recurring: true}),
  ],
  refunds: [{title: 'Taxi', amount: 5, categoryId: 'transport', date: '2026-11-04T10:00:00'}],
};

it('sets a month under way beside the same days of the one before, and a finished one beside all of it', () => {
  expect(moneyPeriods('2026-11', 1, '2026-11-05').before).toEqual({start: '2026-10-01', next: '2026-10-06'});
  const over = moneyPeriods('2026-10', 1, '2026-11-05');
  expect(over.before).toEqual(over.wholeBefore);
});

it('never reaches past a shorter month before', () => {
  // The 30th of March beside a February of 28 days.
  const {before, wholeBefore} = moneyPeriods('2027-03', 1, '2027-03-30');
  expect(before).toEqual(wholeBefore);
});

describe('a month under way', () => {
  const report = moneyReport(rows, moneyPeriods('2026-11', 1, '2026-11-05'), '2026-11-05');

  it('adds up what was spent, less what came back, day by day', () => {
    expect(report.pace.here).toEqual([30, 30, 75, 970, 970]);
    expect(report.pace.before).toHaveLength(31);
    expect(report.pace.before.at(-1)).toBe(140);
    expect([report.spent, report.spentBefore]).toEqual([970, 40]);
  });

  it('counts the payments and the empty days, and takes the middle one of those somebody chose', () => {
    expect([report.count, report.usual, report.days, report.emptyDays]).toEqual([4, 25, 5, 2]);
  });

  it('leaves the bills out of the weekdays, and says that it did', () => {
    // Sunday the 1st 30, Tuesday the 3rd 45, and nothing on Wednesday for the rent.
    expect(report.weekdays).toEqual([30, 0, 45, 0, 0, 0, 0]);
    expect(report.hasBills).toBe(true);
    expect(report.largest.map(({title}) => title)).toEqual(['Rent', 'Taxi to the market', 'Lunch', 'taxi']);
  });

  it('knows what each category had by the same day', () => {
    expect([...report.categoriesBefore]).toEqual([['transport', 40]]);
  });
});

it('says nothing about the month before when nothing was entered in it', () => {
  expect(moneyReport(rows, moneyPeriods('2026-10', 1, '2026-11-05'), '2026-11-05').spentBefore).toBeNull();
});

it('takes titles of one thing together, under the category last used', () => {
  const [first] = paidFor(
    {payments: rows.payments.slice(2, 5), refunds: rows.refunds},
    {payments: rows.payments.slice(0, 1), refunds: []},
  );
  expect(first).toMatchObject({categoryId: 'work', count: 2, spent: 45, countBefore: 1, spentBefore: 40});
});

it('knows the moment only of a payment somebody made at a known time', () => {
  expect(momentOfPayment(paid('2026-11-03T08:20:00', 'a', 1))).toBe(new Date('2026-11-03T08:20:00').getTime());
  expect(momentOfPayment(paid('2026-11-03', 'a', 1))).toBeNull();
  expect(momentOfPayment(paid('2026-11-03T08:20:00', 'a', 1, {recurring: true}))).toBeNull();
});

it('names hours only when most payments say when they were made', () => {
  const timed = Array.from({length: 5}, (_, index) => paid(`2026-11-0${index + 1}T08:10:00`, 'a', 2));
  const untimed = Array.from({length: 6}, (_, index) => paid(`2026-11-0${index + 1}`, 'b', 2));
  expect(paidByHour(timed)?.[8]).toBe(10);
  expect(paidByHour(timed.slice(1))).toBeNull();
  expect(paidByHour([...timed, ...untimed])).toBeNull();
});
