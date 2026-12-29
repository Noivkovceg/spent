/** What is paid for again and again, offered on an empty Add spent form. */
import {shiftIsoDay} from '../../../src/domain/dates';
import {usualPayments, type PaidBefore} from '../../../src/domain/usualPayments';

/** Monday, 14 December 2026, ten past six in the evening. */
const NOW = new Date(2026, 11, 14, 18, 10);
const ago = (days: number): string => shiftIsoDay('2026-12-14', -days);
const paid = (title: string, amount: number, days: number, more: Partial<PaidBefore> & {clock?: string} = {}) => {
  const {clock = '12:00', ...rest} = more;
  return {
    title,
    amount,
    categoryId: 'transport',
    accountId: 'cash',
    date: `${ago(days)}T${clock}:00`,
    recurring: false,
    ...rest,
  };
};
const times = (title: string, amount: number, days: readonly number[], more: Parameters<typeof paid>[3] = {}) =>
  days.map(day => paid(title, amount, day, more));
const titlesOf = (payments: readonly PaidBefore[], now = NOW) => usualPayments(payments, now).map(one => one.title);

it('three times within 60 days is usual; twice, or a third time before that, is not', () => {
  expect(titlesOf(times('Taxi to the market', 25, [1, 9]))).toEqual([]);
  expect(titlesOf(times('Taxi to the market', 25, [1, 9, 61]))).toEqual([]);
  expect(titlesOf(times('Taxi to the market', 25, [1, 9, 60]))).toEqual(['Taxi to the market']);
  expect(titlesOf([])).toEqual([]);
});

it('one title however it was typed, called what it was called last', () => {
  expect(
    titlesOf([
      paid('taxi to the market ', 25, 9),
      paid('TAXI TO THE MARKET', 25, 5),
      paid(' Taxi to the market', 25, 1),
    ]),
  ).toEqual(['Taxi to the market']);
});

it('what a rule pays, what has no title and what cost nothing are left out', () => {
  expect(titlesOf(times('Rent', 900, [1, 31, 59], {recurring: true}))).toEqual([]);
  expect(titlesOf(times('  ', 25, [1, 2, 3]))).toEqual([]);
  expect(titlesOf(times('Free ride', 0, [1, 2, 3]))).toEqual([]);
  // Twice by hand and once by the rule is twice.
  expect(titlesOf([...times('Internet', 90, [3, 33]), paid('Internet', 90, 20, {recurring: true})])).toEqual([]);
});

it('offers the amount paid most often, and of two paid equally often the later one', () => {
  const amountOf = (amounts: readonly number[]) =>
    // The first is the oldest.
    usualPayments(
      amounts.map((amount, i) => paid('Taxi to the market', amount, amounts.length - i)),
      NOW,
    )[0]?.amount;
  expect(amountOf([25, 25, 35])).toBe(25);
  expect(amountOf([25, 35, 25, 35])).toBe(35);
  expect(amountOf([15, 20, 35])).toBe(35);
  expect(amountOf([0.3, 0.1 + 0.2, 5])).toBeCloseTo(0.3);
});

it('takes the category and the account of the latest payment, whatever order the rows come in', () => {
  const rows = [
    paid('Taxi to the market', 25, 1, {categoryId: 'travel', accountId: 'card'}),
    paid('Taxi to the market', 25, 9),
    paid('Taxi to the market', 25, 5),
  ];
  const usual = {title: 'Taxi to the market', amount: 25, categoryId: 'travel', accountId: 'card'};
  expect(usualPayments(rows, NOW)).toEqual([usual]);
  expect(usualPayments([...rows].reverse(), NOW)).toEqual([usual]);
});

it('at most six, those paid often before those paid now and then', () => {
  const rows = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].flatMap((title, i) =>
    times(
      title,
      10,
      Array.from({length: 3 + i}, (_, day) => day + 1),
    ),
  );
  expect(titlesOf(rows)).toEqual(['h', 'g', 'f', 'e', 'd', 'c']);
});

it('the taxi to the office leads in the morning and the taxi home in the evening', () => {
  const rows = [
    ...times('Taxi to the office', 20, [1, 3, 5], {clock: '08:40'}),
    ...times('Taxi to the market', 25, [1, 3, 5], {clock: '18:30'}),
  ];
  expect(titlesOf(rows)).toEqual(['Taxi to the market', 'Taxi to the office']);
  expect(titlesOf(rows, new Date(2026, 11, 14, 8, 30))).toEqual(['Taxi to the office', 'Taxi to the market']);
});

it('midnight is near both sides of it, and a payment without a time is near neither', () => {
  const late = [...times('Night taxi', 30, [2, 3, 4], {clock: '23:40'}), ...times('Coffee', 12, [2, 3, 4])];
  expect(titlesOf(late, new Date(2026, 11, 14, 0, 20))).toEqual(['Night taxi', 'Coffee']);
  const untimed = times('Bread', 4, [2, 3, 4]).map(row => ({...row, date: row.date.slice(0, 10)}));
  expect(titlesOf([...untimed, ...late], new Date(2026, 11, 14, 0, 20))[0]).toBe('Night taxi');
});

it('this weekday comes first, and what was given up a month ago comes last', () => {
  const mondays = times('Pool', 40, [7, 14, 21]);
  expect(titlesOf([...times('Bread', 4, [8, 15, 22]), ...mondays])).toEqual(['Pool', 'Bread']);
  expect(titlesOf([...times('Old gym', 40, [44, 45, 46, 47]), ...times('New gym', 40, [1, 2, 3])])).toEqual([
    'New gym',
    'Old gym',
  ]);
});
