/** "Instead of the taxi, the bus": what is known of a thing, which pair to begin with, and what a swap changes. */
import {
  firstSwap,
  isSameThing,
  paidThing,
  paidThings,
  standInsFor,
  swapOutcome,
  swappable,
  type SwapRows,
} from '../../../src/domain/swap';
import {periodFor} from '../../../src/domain/period';

type Payment = SwapRows['payments'][number];

const pay = (title: string, amount: number, times: number, over: Partial<Payment> = {}, month = '2026-11'): Payment[] =>
  Array.from({length: times}, (_, i) => ({
    title,
    amount,
    categoryId: 'ride',
    date: `${month}-${String(i + 1).padStart(2, '0')}T12:00:00`,
    recurring: false,
    ...over,
  }));
const took = (title: string, ...minutes: Array<number | null>): SwapRows['entries'] =>
  minutes.map(one => ({title, startAt: 1_000, endAt: one === null ? null : 1_000 + one * 60_000}));
const rowsOf = (payments: readonly Payment[], over: Partial<SwapRows> = {}): SwapRows => ({
  payments,
  refunds: [],
  entries: [],
  month: periodFor('2026-11'),
  before: periodFor('2026-10'),
  grown: [],
  ...over,
});
const food = {categoryId: 'food'};

describe('what is known of a thing', () => {
  it('is every payment a goal about it would count, less what came back', () => {
    const rows = rowsOf(
      [...pay('Taxi to the market', 25, 4), ...pay('taxi to the office', 35, 2), ...pay('Taxidermy', 900, 1)],
      {
        refunds: [{title: 'Taxi to the market', amount: 20, date: '2026-11-09'}],
      },
    );
    expect(paidThing('Taxi', rows)).toEqual({
      name: 'Taxi',
      categoryId: 'ride',
      times: 6,
      spent: 150,
      each: 25,
      ms: null,
    });
  });

  it('what one cost is taken from the month before when it was not bought in this one', () => {
    const rows = rowsOf([
      ...pay('Bus', 2, 3, {}, '2026-10'),
      ...pay('Taxi', 25, 4),
      ...pay('Taxi', 90, 4, {}, '2026-10'),
    ]);
    expect(paidThing('bus', rows)).toMatchObject({times: 0, spent: 0, each: 2, categoryId: 'ride'});
    // Bought in both, the month looked back on says it.
    expect(paidThing('Taxi', rows)).toMatchObject({times: 4, each: 25});
    expect(paidThing('Tram', rows)).toEqual({name: 'Tram', categoryId: null, times: 0, spent: 0, each: null, ms: null});
  });

  it('all of it given back says nothing of its price', () => {
    const rows = rowsOf(pay('Bus', 2, 1), {refunds: [{title: 'Bus', amount: 2, date: '2026-11-09'}]});
    expect(paidThing('Bus', rows)).toMatchObject({times: 1, spent: 0, each: null});
  });

  it('how long it takes is the middle one, so a timer left running does not count', () => {
    const of = (...minutes: Array<number | null>) =>
      paidThing('Bus', rowsOf([], {entries: [...took('Bus to work', ...minutes), ...took('Busy', 500)]})).ms;
    expect(of(30, 36, 700)).toBe(36 * 60_000);
    expect(of(30, 36)).toBe(33 * 60_000);
    expect(of(30, null)).toBe(30 * 60_000);
    expect(of(null)).toBeNull();
  });
});

describe('the things to choose from', () => {
  it('are named together, without what a rule pays, the one that weighs most first', () => {
    const things = paidThings(
      rowsOf([
        ...pay('Taxi to the market', 25, 9),
        ...pay('Taxi to the office', 30, 7),
        ...pay('Bus', 2, 4),
        ...pay('Groceries', 150, 5, food),
        ...pay('Gym', 60, 4, {categoryId: 'sport', recurring: true}),
        ...pay('', 5, 4),
      ]),
    );
    expect(things.map(({name, times}) => [name, times])).toEqual([
      ['Taxi', 16],
      ['Groceries', 5],
      ['Bus', 4],
    ]);
  });

  it('only what is bought often can be done less', () => {
    const things = paidThings(rowsOf([...pay('Taxi', 25, 4), ...pay('Cinema', 40, 3)]));
    expect(swappable(things).map(({name}) => name)).toEqual(['Taxi']);
  });

  it('what stands in for it is of its category, the cheaper ones first', () => {
    const things = paidThings(
      rowsOf([
        ...pay('Taxi', 25, 8),
        ...pay('Fuel', 90, 5),
        ...pay('Tram', 3, 1),
        ...pay('Bus', 2, 4),
        ...pay('Bread', 1, 20, food),
      ]),
    );
    expect(standInsFor(paidThing('Taxi', rowsOf(pay('Taxi', 25, 8))), things).map(({name}) => name)).toEqual([
      'Bus',
      'Tram',
      'Fuel',
    ]);
  });
});

describe('the pair to begin with', () => {
  const first = (...payments: Payment[][]) => firstOf([], ...payments);
  const firstOf = (grown: string[], ...payments: Payment[][]) => {
    const pair = firstSwap(paidThings(rowsOf(payments.flat())), grown);
    return pair && [pair.from.name, pair.to?.name ?? null];
  };

  it('is the frequent, dear thing and a cheaper one of its category', () => {
    expect(
      first(
        pay('Taxi to the market', 25, 9),
        pay('Taxi to the office', 30, 7),
        pay('Bus', 2, 4),
        pay('Lunch', 34, 10, food),
      ),
    ).toEqual(['Taxi', 'Bus']);
  });

  it('never the cheap one, though it is the more frequent', () => {
    expect(first(pay('Bus', 2, 24), pay('Taxi', 26, 5))).toEqual(['Taxi', 'Bus']);
  });

  it('is what has just grown, where that is the dear thing of its category', () => {
    const month = [pay('Groceries', 150, 8, food), pay('Taxi', 25, 14), pay('Bus', 2, 5)];
    expect(first(...month)).toEqual(['Groceries', null]);
    expect(firstOf(['Taxi'], ...month)).toEqual(['Taxi', 'Bus']);
    expect(firstOf(['Bus'], ...month)).toEqual(['Groceries', null]);
  });

  it('has no other side when nothing in the category is cheaper', () => {
    expect(first(pay('Taxi', 25, 8), pay('Bread', 1, 9, food))).toEqual(['Taxi', null]);
    expect(first(pay('Taxi', 25, 8), pay('Rental car', 300, 1))).toEqual(['Taxi', null]);
  });

  it('is none where nothing is bought often', () => {
    expect(first(pay('Taxi', 25, 3), pay('Bus', 2, 3))).toBeNull();
    expect(first()).toBeNull();
  });
});

it('a thing and a part of it cannot stand in for each other', () => {
  expect(isSameThing('Taxi', 'taxi to the market')).toBe(true);
  expect(isSameThing('Taxi to the market', 'Taxi')).toBe(true);
  expect(isSameThing('Taxi to the market', 'Taxi to the office')).toBe(false);
});

describe('what it comes to', () => {
  const taxi = {each: 25, ms: 20 * 60_000};
  it('is the difference in price times how often, and the difference in time for one', () => {
    expect(swapOutcome(taxi, {each: 2, ms: 36 * 60_000}, 6)).toEqual({kept: 138, longer: 16 * 60_000});
    expect(swapOutcome(taxi, {each: 30, ms: 15 * 60_000}, 2)).toEqual({kept: -10, longer: -5 * 60_000});
    expect(swapOutcome(taxi, {each: 0, ms: null}, 1)).toEqual({kept: 25, longer: null});
  });
  it('is not known without both prices', () => {
    expect(swapOutcome(taxi, {each: null, ms: null}, 6)).toBeNull();
    expect(swapOutcome({each: null, ms: null}, taxi, 6)).toBeNull();
  });
});
