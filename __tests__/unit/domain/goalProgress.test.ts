/** How a goal is going (Spent, stage 4): what belongs to it, whether its pace is enough, and what a new one starts from. */
import {
  askedDays,
  commonTitles,
  goalSaving,
  goalShare,
  goalsNow,
  goalValue,
  goalWeeks,
  isAbout,
  monthGoalStanding,
  passedOf,
  standingOf,
  startingDirection,
  startingTarget,
  steppedTarget,
  subjectFacts,
  weeksOver,
  windowOf,
  type GoalRows,
} from '../../../src/domain/goalProgress';
import {periodFor} from '../../../src/domain/period';
import type {MonthGoalData} from '../../../src/domain/goals';
import type {HabitData, HabitEntryData} from '../../../src/domain/habits';
import type {TimeEntryData} from '../../../src/domain/time';
import type {IsoDay} from '../../../src/domain/types';

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const entry = (
  title: string,
  day: string,
  from: string,
  to: string | null,
  categoryId: string | null = null,
): TimeEntryData => ({
  id: `${title} ${day} ${from}`,
  userId: 'u1',
  taskId: null,
  title,
  categoryId,
  startAt: at(day, from),
  endAt: to === null ? null : at(day, to),
});

it('a goal is about its title, however it is written, or about a whole category', () => {
  expect(isAbout({title: 'Taxi', categoryId: 'ride'}, {title: 'taxi ', categoryId: null})).toBe(true);
  expect(isAbout({title: 'Taxi', categoryId: 'ride'}, {title: 'Bus', categoryId: 'ride'})).toBe(false);
  expect(isAbout({title: '', categoryId: 'ride'}, {title: 'Bus', categoryId: 'ride'})).toBe(true);
  expect(isAbout({title: '', categoryId: null}, {title: 'Bus', categoryId: null})).toBe(false);
});

it('a goal about the taxi counts every taxi, wherever it went, in money, in times and in time', () => {
  const window = windowOf(periodFor('2026-11'));
  const rows = {
    payments: [
      {title: 'Taxi to the market', categoryId: 'ride', amount: 25},
      {title: 'Taxi to the office', categoryId: 'ride', amount: 35},
      {title: 'Taxidermy', categoryId: 'fun', amount: 500},
      {title: 'Call a taxi', categoryId: 'fun', amount: 1},
    ],
    refunds: [{title: 'Taxi to the office', categoryId: 'ride', amount: 10}],
    entries: [
      entry('Taxi to the market', '2026-11-02', '18:00', '18:20'),
      entry('Taxi', '2026-11-03', '18:00', '18:30'),
    ],
  };
  const now = at('2026-11-30', '12:00');
  expect(subjectFacts({title: 'Taxi', categoryId: null}, rows, window, now)).toEqual({
    spent: 50,
    times: 2,
    ms: 50 * 60_000,
  });
  expect(subjectFacts({title: 'taxi to the market', categoryId: null}, rows, window, now)).toMatchObject({
    spent: 25,
    times: 1,
  });
  const weeks = weeksOver(periodFor('2026-11'), 1).slice(1, 2);
  const goal = {title: 'Taxi', categoryId: null, kind: 'atMost' as const, minutes: 60};
  expect(goalWeeks(goal, rows.entries, weeks, now)[0]?.minutes).toBe(50);
});

it('counts a subject up: money less what came back, one ride for a payment that was also timed, time once', () => {
  const window = windowOf(periodFor('2026-11'));
  const facts = subjectFacts(
    {title: 'Taxi', categoryId: null},
    {
      payments: [
        {title: 'Taxi', categoryId: 'ride', amount: 10.1},
        {title: 'taxi', categoryId: 'ride', amount: 20.2},
        {title: 'Bus', categoryId: 'ride', amount: 2},
      ],
      refunds: [{title: 'Taxi', categoryId: 'ride', amount: 5}],
      entries: [
        entry('Taxi', '2026-11-02', '08:00', '09:00'),
        // At the same time: the hour counts once.
        entry('Taxi', '2026-11-02', '08:30', '09:00'),
        entry('Taxi', '2026-10-02', '08:00', '09:00'),
        entry('Taxi', '2026-11-30', '08:00', null),
      ],
    },
    window,
    at('2026-11-30', '08:30'),
  );
  expect(facts).toEqual({spent: 25.3, times: 3, ms: 90 * 60_000});
  expect(goalValue('money', facts, null)).toBe(25.3);
  expect(goalValue('count', facts, null)).toBe(3);
  expect(goalValue('time', facts, null)).toBe(90);
  expect(goalValue('habit', facts, 0.456)).toBe(46);
  expect(goalValue('habit', facts, null)).toBeNull();
  expect(goalValue('words', facts, null)).toBeNull();
});

it('at most: over it is over for good; until then the pace decides, but not in the first days', () => {
  const most = {direction: 'atMost' as const, target: 8};
  expect(standingOf(most, 9, 0.2)).toBe('missed');
  expect(standingOf(most, 8, 1)).toBe('kept');
  expect(standingOf(most, 2, 0.1)).toBe('onPace');
  expect(standingOf(most, 4, 0.5)).toBe('onPace');
  expect(standingOf(most, 5, 0.5)).toBe('offPace');
});

it('at least: reached is reached; until then the pace decides, but not in the first days', () => {
  const least = {direction: 'atLeast' as const, target: 600};
  expect(standingOf(least, 600, 0.3)).toBe('kept');
  expect(standingOf(least, 599, 1)).toBe('missed');
  expect(standingOf(least, 0, 0.1)).toBe('onPace');
  expect(standingOf(least, 300, 0.5)).toBe('onPace');
  expect(standingOf(least, 280, 0.5)).toBe('offPace');
});

it('own words are ticked off by hand; a habit is settled by the end of the month only', () => {
  const words = {kind: 'words' as const, direction: 'atLeast' as const, target: 0};
  expect(monthGoalStanding({...words, doneAt: 1}, null, 0.2)).toBe('kept');
  expect(monthGoalStanding({...words, doneAt: null}, null, 0.2)).toBe('open');
  expect(monthGoalStanding({...words, doneAt: null}, null, 1)).toBe('missed');
  const habit = {kind: 'habit' as const, direction: 'atLeast' as const, target: 80, doneAt: null};
  expect(monthGoalStanding(habit, null, 0.5)).toBe('open');
  expect(monthGoalStanding(habit, 90, 0.5)).toBe('onPace');
  expect(monthGoalStanding(habit, 70, 0.5)).toBe('offPace');
  expect(monthGoalStanding(habit, 80, 1)).toBe('kept');
  expect(monthGoalStanding(habit, 79, 1)).toBe('missed');
  expect(monthGoalStanding({...habit, direction: 'atMost'}, 70, 1)).toBe('kept');
  // So is the phone's average day: a bad one can still be made up for.
  const phone = {kind: 'screen' as const, direction: 'atMost' as const, target: 120, doneAt: null};
  expect(monthGoalStanding(phone, 130, 0.5)).toBe('offPace');
  expect(monthGoalStanding(phone, 110, 0.5)).toBe('onPace');
  expect(monthGoalStanding(phone, 130, 1)).toBe('missed');
  expect(monthGoalStanding({kind: 'count', direction: 'atMost', target: 8, doneAt: null}, 9, 0.5)).toBe('missed');
});

it('how much of a month is over', () => {
  const window = windowOf(periodFor('2026-11'));
  expect(passedOf(window, at('2026-10-20', '12:00'))).toBe(0);
  expect(passedOf(window, at('2026-11-16', '00:00'))).toBeCloseTo(0.5, 2);
  expect(passedOf(window, at('2026-12-20', '12:00'))).toBe(1);
});

it("a month's weeks are whole weeks, from the day the user's week starts on", () => {
  const november = periodFor('2026-11'); // the 1st is a Sunday
  expect(weeksOver(november, 1).map(week => week.start)).toEqual([
    '2026-10-26',
    '2026-11-02',
    '2026-11-09',
    '2026-11-16',
    '2026-11-23',
    '2026-11-30',
  ]);
  expect(weeksOver(november, 0).map(week => week.start)).toEqual([
    '2026-11-01',
    '2026-11-08',
    '2026-11-15',
    '2026-11-22',
    '2026-11-29',
  ]);
});

it('a time goal week by week; a week that has not begun is left out', () => {
  const goal = {title: 'Study', categoryId: null, kind: 'atLeast' as const, minutes: 120};
  const weeks = weeksOver(periodFor('2026-11'), 1).slice(1, 4);
  const entries = [
    entry('Study', '2026-11-03', '09:00', '11:30'),
    entry('Study', '2026-11-10', '09:00', '09:30'),
    entry('Walk', '2026-11-10', '10:00', '12:30'),
  ];
  expect(goalWeeks(goal, entries, weeks, at('2026-11-13', '12:00'))).toEqual([
    {week: weeks[0], minutes: 150, standing: 'kept', over: true},
    {week: weeks[1], minutes: 30, standing: 'offPace', over: false},
  ]);
});

it('a new goal starts clearly different from last time and within reach', () => {
  expect(startingTarget('count', 'atMost', 14)).toBe(8);
  expect(startingTarget('count', 'atMost', 1)).toBe(0);
  expect(startingTarget('count', 'atLeast', 0)).toBe(4);
  expect(startingTarget('count', 'atLeast', 10)).toBe(13);
  expect(startingTarget('money', 'atMost', 1237)).toBe(990);
  expect(startingTarget('money', 'atMost', 3.7)).toBe(3);
  expect(startingTarget('money', 'atMost', 0)).toBe(0);
  expect(startingTarget('money', 'atLeast', 100)).toBe(120);
  expect(startingTarget('time', 'atMost', 40 * 60)).toBe(30 * 60);
  expect(startingTarget('time', 'atLeast', 8 * 60)).toBe(10 * 60);
  expect(startingTarget('time', 'atMost', 30)).toBe(60);
  expect(startingTarget('habit', 'atLeast', 30)).toBe(50);
  expect(startingTarget('habit', 'atLeast', 72)).toBe(90);
  expect(startingTarget('habit', 'atLeast', 95)).toBe(100);
  expect(startingTarget('words', 'atLeast', 0)).toBe(0);
});

it('says what a goal saves, and nothing when it is not about spending less', () => {
  const last = {spent: 320, times: 14};
  const saving = (kind: 'money' | 'count' | 'time', direction: 'atMost' | 'atLeast', target: number, was = last) =>
    goalSaving({kind, direction, target}, was);
  expect(saving('money', 'atMost', 250)).toBe(70);
  expect(saving('count', 'atMost', 7)).toBe(160);
  expect(saving('count', 'atMost', 14)).toBeNull();
  expect(saving('count', 'atLeast', 7)).toBeNull();
  expect(saving('count', 'atMost', 7, {spent: 320, times: 0})).toBeNull();
  expect(saving('time', 'atMost', 60)).toBeNull();
  expect(saving('money', 'atMost', 0, {spent: 0, times: 0})).toBeNull();
});

describe('the goals of a month', () => {
  const november = periodFor('2026-11');
  const goal = (over: Partial<MonthGoalData>): MonthGoalData => ({
    id: 'g1',
    userId: 'u1',
    month: '2026-11',
    kind: 'count',
    direction: 'atMost',
    title: '',
    categoryId: null,
    habitId: null,
    target: 8,
    baseline: 14,
    doneAt: null,
    sortOrder: 0,
    ...over,
  });
  const noted = (day: string, state: HabitEntryData['state'] = 'done'): HabitEntryData =>
    ({id: day, habitId: 'h1', day, state, value: 0, source: 'hand', note: ''}) as HabitEntryData; // a plain day
  const read = {id: 'h1', title: 'Read', kind: 'yesNo', times: 1, perDays: 1} as HabitData; // what a share reads
  const rows = (over: Partial<GoalRows>): GoalRows => ({
    payments: [],
    refunds: [],
    entries: [],
    habits: [read],
    habitEntries: [],
    screen: [],
    ...over,
  });
  const taxi = {title: 'Taxi', categoryId: 'ride', amount: 10};

  it('counts what is there and says how it stands', () => {
    const [now] = goalsNow(
      [goal({title: 'Taxi'})],
      rows({payments: [taxi, taxi]}),
      november,
      at('2026-11-16', '00:00'),
    );
    expect(now).toMatchObject({habit: '', value: 2, standing: 'onPace', over: false});
    const [then] = goalsNow(
      [goal({title: 'Taxi'})],
      rows({payments: [taxi, taxi]}),
      november,
      at('2026-12-01', '00:00'),
    );
    expect(then).toMatchObject({value: 2, standing: 'kept', over: true});
  });

  it('the phone, or one app, by its average day', () => {
    const day = (date: IsoDay, chat: number) => ({
      day: date,
      ms: 100 * 60_000,
      unlocks: 0,
      spans: [],
      apps: [{app: 'chat', name: 'Chat', ms: chat * 60_000, opens: 1}],
    });
    const screen = [day('2026-11-02', 40), day('2026-11-03', 20)];
    const values = (known: GoalRows['screen']) =>
      goalsNow(
        [goal({kind: 'screen', title: '', target: 90}), goal({kind: 'screen', title: 'Chat', target: 45})],
        rows({screen: known}),
        november,
        at('2026-11-16', '00:00'),
      ).map(({value, standing}) => [value, standing]);
    expect(values(screen)).toEqual([
      [100, 'offPace'],
      [30, 'onPace'],
    ]);
    // Nothing known is no good day.
    expect(values([])).toEqual([
      [null, 'open'],
      [null, 'open'],
    ]);
  });

  it('a habit is asked about from its first day on, and today only once it is noted', () => {
    const habit = goal({kind: 'habit', direction: 'atLeast', habitId: 'h1', title: 'Read', target: 80});
    const until = (entries: HabitEntryData[]) =>
      goalsNow([habit], rows({habitEntries: entries}), november, at('2026-11-14', '12:00'))[0];
    // From the 10th to the 13th: three of four.
    const days = [noted('2026-11-10'), noted('2026-11-11'), noted('2026-11-13')];
    expect(until(days)).toMatchObject({habit: 'Read', value: 75});
    expect(until([...days, noted('2026-11-14')])).toMatchObject({value: 80});
    // Nothing noted: nothing to say yet.
    expect(until([])).toMatchObject({value: null, standing: 'open'});
  });

  it('a habit that is gone keeps its name in the goal', () => {
    const [now] = goalsNow(
      [goal({kind: 'habit', habitId: 'gone', title: 'Walk'})],
      rows({habitEntries: [noted('2026-11-02')]}),
      november,
      at('2026-11-14', '12:00'),
    );
    expect(now).toMatchObject({habit: 'Walk', value: null, standing: 'open'});
  });

  it('the days asked about begin with the first note, also one of the month before', () => {
    expect(askedDays([noted('2026-11-28'), noted('2026-11-29')], november, '2026-12-05')).toHaveLength(3);
    expect(askedDays([noted('2026-10-20')], november, '2026-11-02')).toEqual(['2026-11-01', '2026-11-02']);
    expect(askedDays([], november, '2026-11-02')).toEqual([]);
  });

  it('a bar is never longer than its track; more than nothing fills a goal of nothing', () => {
    expect(goalShare(8, 4)).toBe(0.5);
    expect(goalShare(8, 14)).toBe(1);
    expect(goalShare(0, 0)).toBe(0);
    expect(goalShare(0, 1)).toBe(1);
  });

  it('what a new goal is probably about: the most money, the most times, the most time', () => {
    const window = windowOf(november);
    const some = {
      payments: [taxi, {...taxi, title: 'taxi '}, {title: 'Rent', categoryId: null, amount: 700}, {...taxi, title: ''}],
      entries: [
        entry('Study', '2026-11-02', '08:00', '10:00'),
        entry('Walk', '2026-11-02', '10:00', '11:00'),
        entry('Sleep', '2026-10-02', '10:00', '20:00'),
      ],
    };
    const now = at('2026-12-01', '00:00');
    expect(commonTitles('money', some, window, now, 5)).toEqual(['Rent', 'Taxi']);
    expect(commonTitles('count', some, window, now, 5)).toEqual(['Taxi', 'Rent']);
    expect(commonTitles('count', some, window, now, 1)).toEqual(['Taxi']);
    expect(commonTitles('time', some, window, now, 5)).toEqual(['Study', 'Walk']);
  });
});

it('a pace that is only just over, or only just under, is on pace', () => {
  // 18 of 30 days are over: 5 rides are 8.3 in the end.
  expect(standingOf({direction: 'atMost', target: 8}, 5, 0.6)).toBe('onPace');
  expect(standingOf({direction: 'atMost', target: 8}, 6, 0.6)).toBe('offPace');
  expect(standingOf({direction: 'atLeast', target: 10}, 5.8, 0.6)).toBe('onPace');
  expect(standingOf({direction: 'atLeast', target: 10}, 5.6, 0.6)).toBe('offPace');
});

describe('the way and the size of a new goal', () => {
  it('money and times are cut down, unless there was nothing to cut; time goes back to where it was', () => {
    expect(startingDirection('money', 100, 50)).toBe('atMost');
    expect(startingDirection('count', 14, 6)).toBe('atMost');
    expect(startingDirection('count', 0, 0)).toBe('atLeast');
    expect(startingDirection('time', 600, 300)).toBe('atMost');
    expect(startingDirection('time', 300, 600)).toBe('atLeast');
    expect(startingDirection('habit', 40, 60)).toBe('atLeast');
    expect(startingDirection('words', 0, 0)).toBe('atLeast');
    expect(startingDirection('screen', 90, 200)).toBe('atMost');
  });

  it('the phone gets quarters of an hour a day, a fifth less than it had', () => {
    expect(startingTarget('screen', 'atMost', 200)).toBe(150);
    expect(startingTarget('screen', 'atMost', 10)).toBe(15);
    expect(steppedTarget('screen', 'atMost', 150, 1)).toBe(165);
    expect(steppedTarget('screen', 'atMost', 100, -1)).toBe(90);
    expect(steppedTarget('screen', 'atMost', 1440, 1)).toBe(1440);
  });

  it('goes up and down by one, and by five once it is large, onto whole steps', () => {
    expect(steppedTarget('count', 'atMost', 8, -1)).toBe(7);
    expect(steppedTarget('count', 'atMost', 20, 1)).toBe(25);
    expect(steppedTarget('count', 'atMost', 25, -1)).toBe(20);
    expect(steppedTarget('count', 'atMost', 20, -1)).toBe(19);
    expect(steppedTarget('time', 'atLeast', 33 * 60, 1)).toBe(35 * 60);
    expect(steppedTarget('time', 'atLeast', 90, 1)).toBe(120);
    expect(steppedTarget('time', 'atLeast', 90, -1)).toBe(60);
    expect(steppedTarget('habit', 'atLeast', 75, 1)).toBe(80);
  });

  it('stays within what makes sense: "at most none" is a goal, "at least none" is not', () => {
    expect(steppedTarget('count', 'atMost', 1, -1)).toBe(0);
    expect(steppedTarget('count', 'atMost', 0, -1)).toBe(0);
    expect(steppedTarget('count', 'atLeast', 1, -1)).toBe(1);
    expect(steppedTarget('time', 'atMost', 60, -1)).toBe(60);
    expect(steppedTarget('habit', 'atLeast', 100, 1)).toBe(100);
    expect(steppedTarget('habit', 'atLeast', 10, -1)).toBe(10);
  });
});

it('titles that go together are offered as one, then on their own', () => {
  const pay = (title: string, amount: number, times: number, categoryId = 'ride') =>
    Array.from({length: times}, () => ({title, categoryId, amount}));
  const payments = [
    ...pay('Taxi to the market', 25, 5),
    ...pay('taxi to the office', 20, 4),
    ...pay('Groceries', 30, 6, 'food'),
    ...pay('2 coffees', 10, 2, 'food'),
    ...pay('2 teas', 5, 2, 'food'),
  ];
  const window = windowOf(periodFor('2026-11'));
  const offered = (kind: 'money' | 'count', limit: number) =>
    commonTitles(kind, {payments, entries: []}, window, 0, limit);
  expect(offered('count', 4)).toEqual(['Taxi', 'Groceries', 'Taxi to the market', 'taxi to the office']);
  expect(offered('money', 2)).toEqual(['Taxi', 'Groceries']);
  expect(offered('count', 9)).not.toContain('2');

  // One that is there by itself is offered once, with all it covers.
  const own = [...pay('Taxi', 25, 2), ...pay('Taxi to the market', 25, 3)];
  expect(commonTitles('count', {payments: own, entries: []}, window, 0, 4)).toEqual(['Taxi', 'Taxi to the market']);
});
