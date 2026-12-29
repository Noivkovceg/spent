/** How the monthly review reads (Spent, stage 4): every finding in the app's own English, on invented figures. */
import {i18n} from '../../../../src/i18n';
import type {Finding} from '../../../../src/domain/monthFindings';
import {HOUR_MS, MINUTE_MS} from '../../../../src/domain/time';
import {
  comparedIn,
  findingText,
  FINDING_ICONS,
  wordsForGoal,
  type Say,
} from '../../../../src/features/review/findingText';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../harness/mocks/localize';

const say: Say = {
  t: i18n.t,
  amount: value => `€${value}`,
  length: ms => `${Math.round((ms / HOUR_MS) * 100) / 100} h`,
  category: id => (id === null ? 'No category' : id === 'ride' ? 'Transport' : 'Food'),
};
/** The heading and its sentences, as one reads them. */
const read = (finding: Finding): string => {
  const {title, body} = findingText(finding, say);
  return [title, ...body].join(' | ');
};
const NO_PATTERN = {hours: null, days: null, during: null};
const taxi = {
  kind: 'title',
  change: 'more',
  title: 'Taxi',
  categoryId: 'ride',
  count: 14,
  spent: 98,
  before: {count: 6, spent: 41},
  pattern: NO_PATTERN,
} as const satisfies Finding;

beforeEach(() => setMockUses24HourClock(true));
afterEach(() => resetLocalizeMock());

describe('money', () => {
  it('what grew: how much more, how often, the month before, and when', () => {
    expect(
      read({...taxi, pattern: {hours: {from: 8, to: 10, count: 9}, days: null, during: {title: 'Commute', count: 8}}}),
    ).toBe(
      'Taxi cost €57 more | 14 times, €98 in all. The month before it was 6 times, €41. | ' +
        '9 of 14 were between 08:00 and 10:00. | 8 of 14 were during Commute.',
    );
  });

  it('says "all" when every one agrees', () => {
    expect(
      read({...taxi, pattern: {hours: {from: 22, to: 24, count: 14}, days: null, during: {title: 'Work', count: 14}}}),
    ).toContain('All of them were between 22:00 and 00:00. | All of them were during Work.');
    const on = (days: {on: 'weekend' | 5; count: number}) =>
      findingText({...taxi, pattern: {...NO_PATTERN, days}}, say).body[1];
    expect(on({on: 'weekend', count: 14})).toBe('All of them were at the weekend.');
    expect(on({on: 'weekend', count: 9})).toBe('9 of 14 were at the weekend.');
    expect(on({on: 5, count: 14})).toBe('All of them were on a Friday.');
    expect(on({on: 5, count: 9})).toBe('9 of 14 were on a Friday.');
  });

  it('one name for several titles says which they are', () => {
    expect(read({...taxi, together: ['Taxi to the market', 'Taxi to the office']})).toBe(
      'Taxi cost €57 more | 14 times, €98 in all. The month before it was 6 times, €41. | ' +
        'Taxi to the market and Taxi to the office together.',
    );
    expect(read({...taxi, together: ['Taxi to the market', 'Taxi to the office', 'Taxi late']})).toContain(
      'Taxi to the market, Taxi to the office and others like them together.',
    );
  });

  it('what is new, what fell and what stopped', () => {
    expect(read({...taxi, before: {count: 0, spent: 0}})).toBe(
      'Taxi cost €98 more | 14 times, €98 in all. The month before there was none.',
    );
    expect(read({...taxi, change: 'less', count: 1, spent: 7})).toBe(
      'Taxi cost €34 less | 1 time, €7 in all. The month before it was 6 times, €41.',
    );
    expect(read({...taxi, change: 'less', count: 0, spent: 0})).toBe(
      'Taxi cost €41 less | Not once. The month before it was 6 times, €41.',
    );
  });

  it('a category, with the one thing behind it when there is one', () => {
    const food = {kind: 'category', change: 'more', categoryId: 'food', spent: 300, before: 220, mostly: null} as const;
    expect(read(food)).toBe('Food cost €80 more | €300 in all. The month before it was €220.');
    expect(read({...food, change: 'less', spent: 200, mostly: {title: 'Restaurant', change: -15}})).toBe(
      'Food cost €20 less | €200 in all. The month before it was €220. | Most of the difference is Restaurant: €15.',
    );
  });

  it('small payments that add up, rounded where the last cent says nothing', () => {
    const coffee = {
      kind: 'often',
      title: 'Coffee',
      categoryId: 'food',
      count: 22,
      spent: 66,
      average: 3.0049,
      before: null,
      pattern: NO_PATTERN,
    } as const;
    expect(read(coffee)).toBe('Coffee adds up to €66 | 22 times, about €3 each.');
    expect(read({...coffee, average: 12.4, before: 19})).toBe(
      'Coffee adds up to €66 | 22 times, about €12 each. The month before it was 19 times.',
    );
  });

  it('the largest part, the dearest weekday, the hours, and what went on meanwhile', () => {
    expect(read({kind: 'largest', categoryId: 'food', spent: 300, percent: 42})).toBe(
      'Food was the largest part | 42% of what you spent, €300 in all.',
    );
    expect(read({kind: 'weekday', weekday: 6, perDay: 41.6, otherPerDay: 17.2})).toBe(
      'Saturday costs the most | About €42 on that day of the week, €17 on any other.',
    );
    expect(read({kind: 'hours', from: 18, to: 21, spent: 210, percent: 55})).toBe(
      'Most is spent between 18:00 and 21:00 | 55% of your everyday spending, €210 in all.',
    );
    const work = {kind: 'during', place: 'Work', count: 12, spent: 84, percent: 20, mostly: 'Lunch'} as const;
    expect(read(work)).toBe(
      "€84 was spent during Work | 12 times, 20% of the month's spending. | Most often it was Lunch.",
    );
    expect(read({...work, mostly: null})).not.toContain('Most often');
  });
});

describe('time', () => {
  const study = {
    kind: 'activity',
    change: 'more',
    title: 'Study',
    categoryId: null,
    ms: 24.2 * HOUR_MS,
    beforeMs: 11.6 * HOUR_MS,
  } as const;

  it('long stretches in whole hours, short ones to five minutes', () => {
    expect(read(study)).toBe('Study took 13 h more | 24 h in all. The month before it was 12 h.');
    expect(read({...study, ms: 5 * HOUR_MS + 7 * MINUTE_MS, beforeMs: 0})).toBe(
      'Study took 5.08 h more | 5.08 h in all. The month before there was none.',
    );
    expect(read({...study, change: 'less', ms: 0, beforeMs: 12 * HOUR_MS})).toBe(
      'Study took 12 h less | Not at all. The month before it was 12 h.',
    );
    expect(
      read({kind: 'timeCategory', change: 'more', categoryId: 'ride', ms: 20 * HOUR_MS, beforeMs: 10 * HOUR_MS}),
    ).toBe('Transport took 10 h more | 20 h in all. The month before it was 10 h.');
  });

  it('with no month before: what took the most', () => {
    expect(read({kind: 'longest', title: 'Study', categoryId: null, ms: 30 * HOUR_MS, percent: 61})).toBe(
      'Study took the most time | 30 h in all, 61% of the time you recorded.',
    );
  });

  it('a block with hours nobody named', () => {
    expect(read({kind: 'unnamed', title: 'Work', plannedMs: 160 * HOUR_MS, namedMs: 70 * HOUR_MS})).toBe(
      '90 h of Work have no name | Of 160 h in that block, 70 h say what you did.',
    );
  });

  it('tasks against their plan', () => {
    const tasks = {
      kind: 'plans',
      result: 'longer',
      count: 6,
      plannedMs: 4 * HOUR_MS,
      usedMs: 7 * HOUR_MS,
      furthest: {title: 'Report', plannedMs: HOUR_MS, usedMs: 3 * HOUR_MS},
    } as const;
    expect(read(tasks)).toBe(
      'Tasks took longer than planned | 6 tasks: 4 h planned, 7 h used. | The furthest off was Report: 1 h planned, 3 h used.',
    );
    expect(read({...tasks, result: 'shorter', count: 1, furthest: null})).toBe(
      'Tasks took less time than planned | 1 task: 4 h planned, 7 h used.',
    );
    expect(read({...tasks, result: 'close', furthest: null})).toContain('Tasks took about as long as planned');
  });

  it('a weekly goal over its weeks', () => {
    const goal = {
      kind: 'timeGoal',
      title: 'Study',
      categoryId: null,
      bound: 'atLeast',
      minutes: 600,
      weeks: 4,
      kept: 3,
    } as const;
    expect(read(goal)).toBe('Study met its goal in 3 of 4 weeks | The goal is at least 10 h a week.');
    expect(read({...goal, kept: 4})).toContain('Study met its goal every week');
    expect(read({...goal, title: '', categoryId: 'ride', bound: 'atMost', kept: 0})).toBe(
      'Transport did not meet its goal in any week | The goal is at most 10 h a week.',
    );
  });
});

it('habits: the best, the least, the only one, or all alike', () => {
  const habit = {kind: 'habit', rank: 'most', habitId: 'h1', title: 'Read', percent: 90, before: 70} as const;
  expect(read(habit)).toBe('Read was kept best | 90% of what you planned. The month before it was 70%.');
  expect(read({...habit, rank: 'least', before: null})).toBe('Read was kept least | 90% of what you planned.');
  expect(read({...habit, rank: 'only'})).toContain('How Read went');
  expect(read({kind: 'habitsAlike', count: 3, percent: 80})).toBe(
    'All 3 habits were kept alike | 80% of what you planned.',
  );
});

it('the phone: an average day beside the month before, and the app behind it', () => {
  const HOUR = 3_600_000;
  const phone = {
    kind: 'screen',
    change: 'more',
    perDayMs: 3 * HOUR,
    beforePerDayMs: 2 * HOUR,
    mostly: {name: 'Video', perDayMs: HOUR},
  } as const;
  expect(read(phone)).toBe(
    'Screen time went up by 1 h a day | 3 h a day. The month before it was 2 h. | Most of it was Video, 1 h a day.',
  );
  expect(read({...phone, change: 'less', perDayMs: HOUR, mostly: null})).toBe(
    'Screen time went down by 1 h a day | 1 h a day. The month before it was 2 h.',
  );
  expect(read({...phone, change: 'same', beforePerDayMs: null, mostly: null})).toBe('Screen time was 3 h a day');
  const app = {kind: 'app', change: 'more', name: 'Video', perDayMs: 2 * HOUR, beforePerDayMs: HOUR} as const;
  expect(read(app)).toBe('Video took 1 h a day more | 2 h a day. The month before it was 1 h.');
  expect(read({...app, change: 'less', perDayMs: HOUR, beforePerDayMs: 2 * HOUR})).toContain('took 1 h a day less');
  expect(comparedIn(phone)).toEqual({here: 3 * HOUR, before: 2 * HOUR});
  expect(comparedIn({...phone, beforePerDayMs: null})).toBeNull();
});

it('where no figure could measure a goal, the first words of one are there; a plan that held needs none', () => {
  const words = (finding: Finding) => wordsForGoal(finding, say);
  expect(words({kind: 'weekday', weekday: 6, perDay: 40, otherPerDay: 10})).toBe('Spend less: Saturday');
  expect(words({kind: 'hours', from: 18, to: 21, spent: 1, percent: 1})).toBe('Spend less between 18:00 and 21:00');
  expect(words({kind: 'during', place: 'Work', count: 1, spent: 1, percent: 1, mostly: null})).toBe(
    'Spend less during Work',
  );
  expect(words({kind: 'unnamed', title: 'Work', plannedMs: 2, namedMs: 1})).toBe('Name what I do during Work');
  const plans = {kind: 'plans', count: 5, plannedMs: 1, usedMs: 1, furthest: null} as const;
  expect(words({...plans, result: 'longer'})).toBe('Plan more time for my tasks');
  expect(words({...plans, result: 'shorter'})).toBe('Plan less time for my tasks');
  expect(words({...plans, result: 'close'})).toBeNull();
  expect(words(taxi)).toBeNull();
});

it('two bars where there are two months, and a mark for every kind', () => {
  expect(comparedIn(taxi)).toEqual({here: 98, before: 41});
  expect(comparedIn({kind: 'category', change: 'more', categoryId: 'food', spent: 3, before: 2, mostly: null})).toEqual(
    {
      here: 3,
      before: 2,
    },
  );
  expect(comparedIn({kind: 'activity', change: 'more', title: 'Study', categoryId: null, ms: 5, beforeMs: 4})).toEqual({
    here: 5,
    before: 4,
  });
  const habit = {kind: 'habit', rank: 'only', habitId: 'h1', title: 'Read', percent: 90} as const;
  // A share is part of a whole: 90 % is not drawn as the longest there can be.
  expect(comparedIn({...habit, before: 70})).toEqual({here: 90, before: 70, whole: 100});
  expect(comparedIn({...habit, before: null})).toBeNull();
  expect(comparedIn({kind: 'habitsAlike', count: 2, percent: 80})).toBeNull();
  expect(FINDING_ICONS.title).toBe('wallet');
});
