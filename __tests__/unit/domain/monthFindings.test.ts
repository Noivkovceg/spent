/**
 * What the monthly review says (Spent, stage 4), on invented months: when there is nothing to say, what
 * stands out and what it is compared with, and in which order it is told.
 */
import {
  areaOf,
  goalFrom,
  isGoalSet,
  isWorthReviewing,
  monthFindings,
  monthTotals,
  type Finding,
  type ReviewPayment,
  type ReviewRows,
} from '../../../src/domain/monthFindings';
import {periodFor} from '../../../src/domain/period';
import type {BlockRuleData} from '../../../src/domain/blocks';
import type {HabitData, HabitEntryData} from '../../../src/domain/habits';
import type {TimeEntryData} from '../../../src/domain/time';
import type {IsoDay} from '../../../src/domain/types';
import {shiftIsoDay} from '../../../src/domain/dates';

const NOTHING: ReviewRows = {
  payments: [],
  refunds: [],
  entries: [],
  rules: [],
  blocks: [],
  tasks: [],
  taskEntries: [],
  habits: [],
  habitEntries: [],
  timeGoals: [],
  screen: [],
};

/** November 2026 looked back on from 1 December, weeks from Monday. */
const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const NOVEMBER = {
  month: periodFor('2026-11'),
  before: periodFor('2026-10'),
  now: at('2026-12-01', '18:00'),
  weekOffset: 1,
};
const look = (rows: Partial<ReviewRows>, months = NOVEMBER): Finding[] => monthFindings({...NOTHING, ...rows}, months);
const kinds = (findings: readonly Finding[]) => findings.map(finding => finding.kind);
const only = <K extends Finding['kind']>(findings: readonly Finding[], kind: K) =>
  findings.filter((finding): finding is Extract<Finding, {kind: K}> => finding.kind === kind);

const paid = (title: string, amount: number, date: string, over: Partial<ReviewPayment> = {}): ReviewPayment => ({
  title,
  amount,
  categoryId: 'other',
  date,
  timeEntryId: null,
  recurring: false,
  ...over,
});
/** `count` payments on days one after another from `first`, at one time of day. */
const series = (
  title: string,
  amount: number,
  count: number,
  first: string,
  clock = '12:00',
  over: Partial<ReviewPayment> = {},
  every = 1,
): ReviewPayment[] =>
  Array.from({length: count}, (_, i) => paid(title, amount, `${shiftIsoDay(first, i * every)}T${clock}:00`, over));

let made = 0;
const spent = (
  title: string,
  day: string,
  from: string,
  to: string,
  over: Partial<TimeEntryData> = {},
): TimeEntryData => ({
  id: `e${++made}`,
  userId: 'u1',
  taskId: null,
  title,
  categoryId: null,
  startAt: at(day, from),
  endAt: at(day, to),
  ...over,
});
const daily = (
  title: string,
  count: number,
  first: string,
  from: string,
  to: string,
  over: Partial<TimeEntryData> = {},
) => Array.from({length: count}, (_, i) => spent(title, shiftIsoDay(first, i), from, to, over));

const block = (title: string, startMinute: number, endMinute: number, days = 62): BlockRuleData => ({
  id: `rule ${title}`,
  userId: 'u1',
  title,
  categoryId: null,
  color: '#000000',
  days,
  startMinute,
  endMinute,
  fromDay: '2026-01-01' as IsoDay,
  untilDay: null,
});

/** An ordinary month: the same shopping in both, nothing worth a word. */
const calm = (month: string) => series('Groceries', 20, 9, `${month}-02`, '18:10', {categoryId: 'food'}, 3);

describe('when there is nothing to say', () => {
  it('no records, no findings', () => {
    expect(look({})).toEqual([]);
  });

  it('a few payments are not a pattern', () => {
    expect(look({payments: series('Taxi', 10, 4, '2026-11-03', '08:10')})).toEqual([]);
  });

  it('two months alike say nothing about what grew', () => {
    const findings = look({payments: [...calm('2026-10'), ...calm('2026-11')]});
    expect(kinds(findings).filter(kind => kind === 'title' || kind === 'category')).toEqual([]);
  });

  it('a few hours of recorded time say nothing about time', () => {
    expect(look({entries: [spent('Study', '2026-11-05', '09:00', '11:00')]})).toEqual([]);
  });
});

describe('money', () => {
  const taxi = [
    ...series('Taxi', 10, 6, '2026-10-05', '08:20', {categoryId: 'ride'}),
    // Mondays to Fridays, 08:20: on the way to work.
    ...series('taxi ', 20, 5, '2026-11-02', '08:20', {categoryId: 'ride'}),
    ...series('Taxi', 20, 5, '2026-11-09', '08:20', {categoryId: 'ride'}),
    ...series('Taxi', 30, 4, '2026-11-16', '19:40', {categoryId: 'ride'}),
  ];

  it('what grew is told with its count, its cost, the month before and when it happened', () => {
    const [first, ...rest] = look({
      payments: [...calm('2026-10'), ...calm('2026-11'), ...taxi],
      rules: [block('Commute', 8 * 60, 9 * 60)],
    });
    expect(first).toEqual({
      kind: 'title',
      change: 'more',
      title: 'Taxi',
      categoryId: 'ride',
      count: 14,
      spent: 320,
      before: {count: 6, spent: 60},
      pattern: {
        hours: {count: 10, from: 8, to: 9},
        days: null,
        during: {count: 10, title: 'Commute'},
      },
    });
    // Its category says the same, and is not told again; neither is what was bought during the commute.
    expect(kinds(rest)).not.toContain('category');
    expect(kinds(rest)).not.toContain('during');
  });

  it('what came back is not spending: a refund takes the growth away', () => {
    const payments = [...calm('2026-10'), ...calm('2026-11'), ...taxi];
    const refunds = [{title: 'Taxi', amount: 255, categoryId: 'ride', date: '2026-11-20'}];
    expect(only(look({payments, refunds}), 'title')).toEqual([]);
    // One of the month before is that month's.
    const [again] = only(look({payments, refunds: [{...refunds[0]!, amount: 30, date: '2026-10-20'}]}), 'title');
    expect(again?.before).toEqual({count: 6, spent: 30});
  });

  it('without the month before there is no "more", only what is there', () => {
    const findings = look({payments: [...calm('2026-11'), ...taxi.slice(6)]});
    expect(kinds(findings)).not.toContain('title');
    expect(only(findings, 'largest')).toEqual([{kind: 'largest', categoryId: 'ride', spent: 320, percent: 64}]);
    expect(only(findings, 'often')).toEqual([]); // a ride costs more than most payments here
  });

  it('a month whose records begin late is not compared with', () => {
    const late = series('Taxi', 10, 6, '2026-10-20', '08:20', {categoryId: 'ride'});
    expect(kinds(look({payments: [...late, ...calm('2026-11'), ...taxi.slice(6)]}))).not.toContain('title');
  });

  it('what cost less is told too, also when it was not bought at all', () => {
    const [less] = only(
      look({payments: [...calm('2026-10'), ...calm('2026-11'), ...series('Cinema', 25, 4, '2026-10-06')]}),
      'title',
    );
    expect(less).toMatchObject({change: 'less', title: 'Cinema', count: 0, spent: 0, before: {count: 4, spent: 100}});
    expect(less?.pattern).toEqual({hours: null, days: null, during: null});
  });

  it('a category that grew names the one thing behind it, and a single large payment is that thing', () => {
    const findings = look({
      payments: [
        ...calm('2026-10'),
        ...calm('2026-11'),
        ...series('Lamp', 15, 1, '2026-10-04', '12:00', {categoryId: 'home'}),
        paid('Armchair', 120, '2026-11-14T15:00:00', {categoryId: 'home'}),
      ],
    });
    expect(only(findings, 'category')).toEqual([
      {
        kind: 'category',
        change: 'more',
        categoryId: 'home',
        spent: 120,
        before: 15,
        mostly: {title: 'Armchair', change: 120},
      },
    ]);
  });

  it('a category that fell, with no one thing behind it', () => {
    const several = ['Shoes', 'Hat', 'Scarf', 'Gloves'].map((title, i) =>
      paid(title, 25, `2026-10-1${i}T12:00:00`, {categoryId: 'clothes'}),
    );
    const [fell] = only(look({payments: [...calm('2026-10'), ...several, ...calm('2026-11')]}), 'category');
    expect(fell).toMatchObject({change: 'less', categoryId: 'clothes', spent: 0, before: 100, mostly: null});
  });

  it('small and frequent payments add up', () => {
    const coffee = series('Coffee', 3, 16, '2026-11-02', '10:15', {categoryId: 'food'});
    const [often] = only(look({payments: [...calm('2026-11'), ...coffee]}), 'often');
    expect(often).toEqual({
      kind: 'often',
      title: 'Coffee',
      categoryId: 'food',
      count: 16,
      spent: 48,
      average: 3,
      before: null,
      pattern: {hours: {count: 16, from: 10, to: 11}, days: null, during: null},
    });
    const [compared] = only(
      look({
        payments: [
          ...calm('2026-10'),
          ...calm('2026-11'),
          ...coffee.map(p => ({...p, date: p.date.replace('-11-', '-10-')})),
          ...coffee,
        ],
      }),
      'often',
    );
    expect(compared?.before).toBe(16);
  });

  it('rent is not a habit: a rule sets neither a weekday, nor an hour, nor small payments', () => {
    const rent = series('Room', 5, 10, '2026-11-01', '09:00', {recurring: true, categoryId: 'home'}, 3);
    const findings = look({payments: [...calm('2026-11'), ...rent]});
    expect(kinds(findings)).not.toContain('often');
    expect(kinds(findings)).not.toContain('hours');
  });

  it('a weekday that costs more, unless one large payment is the reason', () => {
    // Saturdays in November 2026: 7, 14, 21, 28.
    const everyDay = series('Lunch', 10, 30, '2026-11-01', '13:00');
    const saturdays = series('Market', 40, 4, '2026-11-07', '11:00', {}, 7);
    const [saturday] = only(look({payments: [...everyDay, ...saturdays]}), 'weekday');
    expect(saturday).toEqual({kind: 'weekday', weekday: 6, perDay: 50, otherPerDay: 10});
    const once = [paid('Sofa', 400, '2026-11-07T11:00:00')];
    expect(only(look({payments: [...everyDay, ...once]}), 'weekday')).toEqual([]);
  });

  it('two weekdays alike: neither is called the one', () => {
    const everyDay = series('Lunch', 10, 30, '2026-11-01', '13:00');
    const both = [
      ...series('Market', 40, 4, '2026-11-07', '11:00', {}, 7),
      ...series('Market', 40, 4, '2026-11-06', '11:00', {}, 7),
    ];
    expect(only(look({payments: [...everyDay, ...both]}), 'weekday')).toEqual([]);
  });

  it('the hours most money goes in, from payments whose time is known', () => {
    const evening = series('Dinner', 15, 14, '2026-11-02', '19:30');
    const morning = series('Bread', 2, 12, '2026-11-02', '08:00');
    expect(only(look({payments: [...evening, ...morning]}), 'hours')).toEqual([
      {kind: 'hours', from: 19, to: 20, spent: 210, percent: 90},
    ]);
    // With only a day, or a midnight nobody chose, the hour is not known.
    const noTime = [...evening, ...morning].map(p => ({...p, date: p.date.slice(0, 10)}));
    expect(only(look({payments: noTime}), 'hours')).toEqual([]);
    const midnight = [...evening, ...morning].map(p => ({...p, date: `${p.date.slice(0, 10)}T00:00:00`}));
    expect(only(look({payments: midnight}), 'hours')).toEqual([]);
  });

  it('what money was spent during: the activity that was timed, or the block', () => {
    const study = daily('Study', 10, '2026-11-02', '14:00', '16:00');
    const snacks = study.map((entry, i) =>
      paid(i < 7 ? 'Snack' : `Thing ${i}`, 6, `2026-11-${String(2 + i).padStart(2, '0')}T15:00:00`, {
        timeEntryId: entry.id,
      }),
    );
    const [during] = only(look({payments: [...calm('2026-11'), ...snacks], entries: study}), 'during');
    expect(during).toEqual({kind: 'during', place: 'Study', count: 10, spent: 60, percent: 25, mostly: 'Snack'});
  });

  it('a timed taxi ride is not "during taxi"', () => {
    const rides = daily('Taxi', 10, '2026-11-02', '08:00', '08:30');
    const payments = rides.map((entry, i) =>
      paid('Taxi', 6, `2026-11-${String(2 + i).padStart(2, '0')}T08:10:00`, {timeEntryId: entry.id}),
    );
    const findings = look({payments: [...calm('2026-11'), ...payments], entries: rides});
    expect(kinds(findings)).not.toContain('during');
    // Nor is one to a place, timed as "Taxi".
    const home = payments.map(payment => ({...payment, title: 'Taxi to the market'}));
    expect(kinds(look({payments: [...calm('2026-11'), ...home], entries: rides}))).not.toContain('during');
  });

  it('taxis to two places stand out as the taxi, with what it is made of', () => {
    const ride = {categoryId: 'ride'};
    const payments = [
      ...calm('2026-10'),
      ...calm('2026-11'),
      ...series('Taxi to the market', 25, 2, '2026-10-05', '18:20', ride),
      ...series('Taxi to the market', 25, 6, '2026-11-02', '18:20', ride, 2),
      ...series('taxi to the office', 20, 5, '2026-11-03', '09:10', ride, 2),
      // Begins with the same letters, and is another thing.
      ...series('Taxidermy', 40, 3, '2026-11-06', '15:00', ride),
    ];
    const refunds = [{title: 'taxi to the office', amount: 10, categoryId: 'ride', date: '2026-11-20'}];
    const findings = only(look({payments, refunds}), 'title');
    expect(findings).toMatchObject([
      {title: 'Taxi', count: 11, spent: 240, before: {count: 2, spent: 50}},
      {title: 'Taxidermy', count: 3, spent: 120, before: {count: 0, spent: 0}},
    ]);
    expect(findings.map(finding => finding.together)).toEqual([
      ['Taxi to the market', 'taxi to the office'],
      undefined,
    ]);
    // The category does not say it again, and the goal it leads to counts them all.
    expect(only(look({payments, refunds}), 'category')).toEqual([]);
    expect(goalFrom(findings[0]!)).toEqual({
      kind: 'count',
      title: 'Taxi',
      categoryId: 'ride',
      habitId: null,
      baseline: 11,
    });
  });

  it('small payments that go together add up together', () => {
    const coffees = [
      ...series('Coffee at work', 3, 6, '2026-11-02', '10:15', {categoryId: 'food'}),
      ...series('Coffee with Sam', 4, 5, '2026-11-10', '16:15', {categoryId: 'food'}),
    ];
    const [often] = only(look({payments: [...calm('2026-11'), ...coffees]}), 'often');
    expect(often).toMatchObject({
      title: 'Coffee',
      count: 11,
      spent: 38,
      together: ['Coffee at work', 'Coffee with Sam'],
    });
  });

  it('payments mostly at the weekend, and mostly on one weekday', () => {
    const base = [...calm('2026-10'), ...calm('2026-11')];
    const weekends = [
      ...series('Cinema', 20, 4, '2026-11-07', '20:00', {}, 7),
      ...series('Cinema', 20, 4, '2026-11-08', '20:00', {}, 7),
    ];
    const [weekend] = only(look({payments: [...base, ...weekends]}), 'title');
    expect(weekend?.pattern.days).toEqual({count: 8, on: 'weekend'});
    const [friday] = only(
      look({payments: [...base, ...series('Cinema', 30, 4, '2026-11-06', '20:00', {}, 7)]}),
      'title',
    );
    expect(friday?.pattern.days).toEqual({count: 4, on: 5});
  });
});

describe('time', () => {
  const base = {
    entries: [
      ...daily('Study', 20, '2026-10-01', '09:00', '10:00', {categoryId: 'learn'}),
      ...daily('Study', 20, '2026-11-02', '09:00', '11:00', {categoryId: 'learn'}),
      ...daily('Walk', 10, '2026-10-01', '18:00', '19:00'),
      ...daily('Walk', 10, '2026-11-02', '18:00', '19:00'),
    ],
  };

  it('what took more, once: its category does not repeat it', () => {
    const findings = look(base);
    expect(only(findings, 'activity')).toEqual([
      {
        kind: 'activity',
        change: 'more',
        title: 'Study',
        categoryId: 'learn',
        ms: 40 * 3_600_000,
        beforeMs: 20 * 3_600_000,
      },
    ]);
    expect(kinds(findings)).not.toContain('timeCategory');
  });

  it('a category made of several small things is told when none of them is', () => {
    const several = ['Reading', 'Piano', 'Chess', 'Letters'].flatMap((title, i) => [
      spent(title, `2026-11-1${i}`, '15:00', '16:50', {categoryId: 'leisure'}),
    ]);
    const [leisure] = only(
      look({
        entries: [
          ...base.entries.slice(40),
          ...base.entries.slice(0, 20),
          ...base.entries.slice(0, 20).map(e => ({
            ...e,
            id: `${e.id}b`,
            startAt: e.startAt + 31 * 86_400_000,
            endAt: (e.endAt ?? 0) + 31 * 86_400_000,
          })),
          ...several,
        ],
      }),
      'timeCategory',
    );
    expect(leisure).toMatchObject({change: 'more', categoryId: 'leisure', beforeMs: 0});
  });

  it('less is told too, and nothing is compared with a month recorded from its middle on', () => {
    const [less] = only(
      look({entries: [...base.entries.slice(20), ...daily('Games', 10, '2026-10-01', '20:00', '22:00')]}).reverse(),
      'activity',
    );
    expect(less?.change).toBeDefined();
    const late = [
      ...daily('Study', 9, '2026-10-20', '09:00', '10:00'),
      ...daily('Study', 20, '2026-11-02', '09:00', '11:00'),
    ];
    expect(only(look({entries: late}), 'activity')).toEqual([]);
  });

  it('with nothing to compare with, what took the most time is told', () => {
    const entries = [
      ...daily('Study', 10, '2026-11-03', '09:00', '12:00'),
      spent('Walk', '2026-11-20', '10:00', '15:00'),
    ];
    const [finding] = only(look({entries}), 'longest');
    expect(finding).toMatchObject({title: 'Study', ms: 30 * 3_600_000, percent: 86});
    expect(goalFrom(finding as Finding)).toMatchObject({kind: 'time', title: 'Study', baseline: 30 * 60});
    expect(areaOf(finding as Finding)).toBe('time');
  });

  it('time in a block that nobody named; a block nothing is ever named in is left alone', () => {
    const findings = look({
      rules: [block('Work', 9 * 60, 17 * 60), block('Sleep', 23 * 60, 7 * 60, 127)],
      entries: daily('Report', 5, '2026-11-02', '09:00', '14:00'),
    });
    // 21 working days of 8 hours; five of them have 5 hours with a name.
    expect(only(findings, 'unnamed')).toEqual([
      {kind: 'unnamed', title: 'Work', plannedMs: 168 * 3_600_000, namedMs: 25 * 3_600_000},
    ]);
    expect(goalFrom(findings[0]!)).toBeNull();
  });

  it('tasks against their plan: longer, shorter or about right', () => {
    const task = (id: string, minutes: number) => ({id, title: id, minutes});
    const work = (taskId: string, from: string, to: string) => spent(taskId, '2026-11-05', from, to, {taskId});
    const tasks = [task('Report', 60), task('Laundry', 30), task('Letters', 30)];
    const [longer] = only(
      look({
        tasks: [...tasks, task('Never timed', 60)],
        taskEntries: [
          work('Report', '09:00', '12:00'),
          work('Laundry', '13:00', '13:30'),
          work('Letters', '14:00', '14:30'),
        ],
      }),
      'plans',
    );
    expect(longer).toEqual({
      kind: 'plans',
      result: 'longer',
      count: 3,
      plannedMs: 2 * 3_600_000,
      usedMs: 4 * 3_600_000,
      furthest: {title: 'Report', plannedMs: 3_600_000, usedMs: 3 * 3_600_000},
    });
    const [shorter] = only(
      look({
        tasks,
        taskEntries: [
          work('Report', '09:00', '09:20'),
          work('Laundry', '13:00', '13:20'),
          work('Letters', '14:00', '14:20'),
        ],
      }),
      'plans',
    );
    expect(shorter).toMatchObject({result: 'shorter', furthest: {title: 'Report'}});
    const [close] = only(
      look({
        tasks,
        taskEntries: [
          work('Report', '09:00', '10:05'),
          work('Laundry', '13:00', '13:30'),
          work('Letters', '14:00', '14:30'),
        ],
      }),
      'plans',
    );
    expect(close).toMatchObject({result: 'close', furthest: null});
    // Two tasks are not enough to say so.
    expect(only(look({tasks: tasks.slice(0, 2), taskEntries: [work('Report', '09:00', '12:00')]}), 'plans')).toEqual(
      [],
    );
  });

  it('weekly goals over the weeks that lie whole in the month', () => {
    const goal = {id: 'g', userId: 'u1', title: 'study', categoryId: null, kind: 'atLeast' as const, minutes: 600};
    const [met] = only(look({...base, timeGoals: [goal, {...goal, id: 'h', title: 'Never done'}]}), 'timeGoal');
    // From Monday 2 November: 2-8, 9-15, 16-22 (six days of study left: 12 h) and 23-29 (none).
    expect(met).toMatchObject({title: 'study', weeks: 4, kept: 3, bound: 'atLeast', minutes: 600});
    expect(only(look({...base, timeGoals: [goal]}), 'timeGoal')).toHaveLength(1);
  });

  it('a clock change moves no time between the days it is counted on', () => {
    // Europe: 25 October 2026 has 25 hours; America: 1 November. Whole nights add up by the clock either way.
    const months = {
      ...NOVEMBER,
      month: periodFor('2026-10'),
      before: periodFor('2026-09'),
      now: at('2026-12-01', '12:00'),
    };
    const entries = daily('Read', 60, '2026-09-01', '20:00', '21:00');
    expect(only(monthFindings({...NOTHING, entries}, months), 'activity')).toEqual([]);
  });
});

describe('habits', () => {
  const habit = (id: string, sortOrder: number, over: Partial<HabitData> = {}): HabitData => ({
    id,
    userId: 'u1',
    title: id,
    question: '',
    note: '',
    kind: 'yesNo',
    unit: '',
    target: 0,
    targetKind: 'atLeast',
    times: 1,
    perDays: 1,
    categoryId: null,
    icon: null,
    color: '#000000',
    reminderMinute: null,
    reminderDays: 127,
    timerBy: 'none',
    timerTitle: '',
    timerMinutes: 0,
    takesMinutes: 0,
    archivedAt: null,
    sortOrder,
    ...over,
  });
  const kept = (habitId: string, first: string, count: number): HabitEntryData[] =>
    Array.from({length: count}, (_, i) => ({
      id: `${habitId} ${first} ${i}`,
      habitId,
      day: shiftIsoDay(first, i),
      state: 'done',
      value: 0,
      source: 'hand',
      note: '',
    }));

  it('the best and the least kept, each with the month before', () => {
    const habits = [habit('Read', 1), habit('Stretch', 2), habit('Never begun', 3)];
    const findings = look({
      habits,
      habitEntries: [
        ...kept('Read', '2026-10-01', 15),
        ...kept('Read', '2026-11-01', 27),
        ...kept('Stretch', '2026-11-01', 9),
      ],
    });
    expect(only(findings, 'habit')).toEqual([
      {kind: 'habit', rank: 'least', habitId: 'Stretch', title: 'Stretch', percent: 30, before: null},
      {kind: 'habit', rank: 'most', habitId: 'Read', title: 'Read', percent: 90, before: 48},
    ]);
  });

  it('one habit has no rank; habits kept alike have none either', () => {
    expect(only(look({habits: [habit('Read', 1)], habitEntries: kept('Read', '2026-11-01', 15)}), 'habit')).toEqual([
      expect.objectContaining({rank: 'only', percent: 50}),
    ]);
    const alike = look({
      habits: [habit('Read', 1), habit('Stretch', 2)],
      habitEntries: [...kept('Read', '2026-11-01', 30), ...kept('Stretch', '2026-11-01', 30)],
    });
    expect(alike).toEqual([{kind: 'habitsAlike', count: 2, percent: 100}]);
  });

  it('two at the bottom: neither is called the least; one begun late in the month is not judged by it', () => {
    const findings = look({
      habits: [habit('Read', 1), habit('Stretch', 2), habit('Walk', 3), habit('Late', 4)],
      habitEntries: [
        ...kept('Read', '2026-11-01', 30),
        ...kept('Stretch', '2026-11-01', 3),
        ...kept('Walk', '2026-11-01', 3),
        ...kept('Late', '2026-11-25', 2),
      ],
    });
    expect(only(findings, 'habit').map(finding => finding.rank)).toEqual(['most']);
  });
});

describe('the month and its order', () => {
  it('a month from the 10th holds its own days', () => {
    const months = {
      month: periodFor('2026-10', 10),
      before: periodFor('2026-09', 10),
      now: at('2026-11-10', '18:00'),
      weekOffset: 1,
    };
    const payments = [
      ...series('Groceries', 20, 9, '2026-09-11', '18:10', {categoryId: 'food'}, 3),
      ...series('Groceries', 20, 9, '2026-10-11', '18:10', {categoryId: 'food'}, 3),
      ...series('Taxi', 20, 8, '2026-11-02', '08:20', {categoryId: 'ride'}),
      // The 10th of November is the next month's.
      paid('Taxi', 500, '2026-11-10T08:20:00', {categoryId: 'ride'}),
    ];
    const [taxi] = only(monthFindings({...NOTHING, payments}, months), 'title');
    expect(taxi).toMatchObject({title: 'Taxi', count: 8, spent: 160, before: {count: 0, spent: 0}});
  });

  it('the first of each part of life comes before the second of any, and there are never too many', () => {
    const payments = [
      ...calm('2026-10'),
      ...calm('2026-11'),
      ...['Taxi', 'Cinema', 'Books', 'Games'].flatMap((title, i) =>
        series(title, 30 + i, 9, '2026-11-02', '08:20', {categoryId: title}),
      ),
      ...['Tea', 'Buns', 'Papers'].flatMap(title => series(title, 5, 20, '2026-11-02', '10:00', {categoryId: title})),
    ];
    const findings = look({
      payments,
      entries: [
        ...daily('Study', 20, '2026-10-01', '09:00', '10:00'),
        ...daily('Study', 20, '2026-11-02', '09:00', '11:00'),
      ],
      timeGoals: [{id: 'g', userId: 'u1', title: 'Study', categoryId: null, kind: 'atLeast', minutes: 60}],
    });
    expect(new Set(findings.slice(0, 2).map(areaOf))).toEqual(new Set(['money', 'time']));
    expect(findings.length).toBeLessThanOrEqual(12);
    expect(only(findings, 'title').map(finding => finding.title)).toEqual(['Games', 'Books', 'Cinema']);
  });

  it('equal ones are told in the same order every time', () => {
    const payments = [
      ...calm('2026-10'),
      ...calm('2026-11'),
      ...series('Bbb', 30, 5, '2026-11-02'),
      ...series('Aaa', 30, 5, '2026-11-02'),
    ];
    expect(only(look({payments}), 'title').map(finding => finding.title)).toEqual(['Aaa', 'Bbb']);
  });
});

describe('the phone', () => {
  const MINUTE = 60_000;
  const days = (from: string, count: number, apps: Record<string, number>) =>
    Array.from({length: count}, (_, index) => ({
      day: shiftIsoDay(from, index),
      ms: Object.values(apps).reduce((sum, minutes) => sum + minutes, 0) * MINUTE,
      unlocks: 0,
      spans: [],
      apps: Object.entries(apps).map(([name, minutes]) => ({app: name, name, ms: minutes * MINUTE, opens: 1})),
    }));

  it('an average day beside the month before, what it mostly was, and the app that changed most', () => {
    const screen = [...days('2026-10-10', 8, {Chat: 60, Video: 30}), ...days('2026-11-03', 9, {Chat: 65, Video: 90})];
    expect(monthFindings({...NOTHING, screen}, NOVEMBER)).toEqual([
      {
        kind: 'screen',
        change: 'more',
        perDayMs: 155 * MINUTE,
        beforePerDayMs: 90 * MINUTE,
        mostly: {name: 'Video', perDayMs: 90 * MINUTE},
      },
      {kind: 'app', change: 'more', name: 'Video', perDayMs: 90 * MINUTE, beforePerDayMs: 30 * MINUTE},
    ]);
  });

  it('with no month before there is only the average day', () => {
    expect(
      monthFindings({...NOTHING, screen: days('2026-11-20', 7, {Chat: 20, Maps: 20, Video: 100})}, NOVEMBER),
    ).toEqual([
      {
        kind: 'screen',
        change: 'same',
        perDayMs: 140 * MINUTE,
        beforePerDayMs: null,
        mostly: {name: 'Video', perDayMs: 100 * MINUTE},
      },
    ]);
  });

  it('a few days known are no month', () => {
    expect(monthFindings({...NOTHING, screen: days('2026-11-20', 6, {Chat: 200})}, NOVEMBER)).toEqual([]);
  });
});

describe('from a finding to a goal', () => {
  const pattern = {hours: null, days: null, during: null};
  const title = {
    kind: 'title' as const,
    change: 'more' as const,
    title: 'Taxi',
    categoryId: 'ride',
    count: 14,
    spent: 320,
    before: {count: 6, spent: 60},
    pattern,
  };

  it('what is bought often is counted, what is dear is measured in money', () => {
    expect(goalFrom(title)).toEqual({kind: 'count', title: 'Taxi', categoryId: 'ride', habitId: null, baseline: 14});
    expect(goalFrom({...title, count: 3})).toMatchObject({kind: 'money', baseline: 320});
    expect(
      goalFrom({
        kind: 'often',
        title: 'Tea',
        categoryId: 'food',
        count: 20,
        spent: 40,
        average: 2,
        before: null,
        pattern,
      }),
    ).toMatchObject({kind: 'count', title: 'Tea', baseline: 20});
    expect(
      goalFrom({kind: 'category', change: 'more', categoryId: 'food', spent: 90, before: 10, mostly: null}),
    ).toMatchObject({kind: 'money', title: '', categoryId: 'food', baseline: 90});
    expect(goalFrom({kind: 'largest', categoryId: 'food', spent: 90, percent: 40})).toMatchObject({kind: 'money'});
  });

  it('time in minutes, a habit in percent', () => {
    expect(
      goalFrom({kind: 'activity', change: 'more', title: 'Study', categoryId: null, ms: 5_400_000, beforeMs: 0}),
    ).toMatchObject({kind: 'time', title: 'Study', baseline: 90});
    expect(
      goalFrom({kind: 'timeCategory', change: 'less', categoryId: 'learn', ms: 5_400_000, beforeMs: 0}),
    ).toMatchObject({kind: 'time', title: '', categoryId: 'learn', baseline: 90});
    const goal = {kind: 'timeGoal' as const, bound: 'atLeast' as const, minutes: 600, weeks: 4, kept: 1};
    expect(goalFrom({...goal, title: 'Study', categoryId: null})).toMatchObject({kind: 'time', title: 'Study'});
    expect(goalFrom({...goal, title: '', categoryId: 'learn'})).toMatchObject({title: '', categoryId: 'learn'});
    expect(
      goalFrom({kind: 'habit', rank: 'least', habitId: 'h1', title: 'Read', percent: 30, before: null}),
    ).toMatchObject({kind: 'habit', habitId: 'h1', baseline: 30});
    expect(goalFrom({kind: 'habitsAlike', count: 3, percent: 80})).toMatchObject({kind: 'habit', habitId: null});
  });

  it('the phone, or one app, in minutes a day', () => {
    const phone = {kind: 'screen', change: 'same', perDayMs: 5_400_000, beforePerDayMs: null, mostly: null} as const;
    expect(goalFrom(phone)).toMatchObject({kind: 'screen', title: '', baseline: 90});
    expect(
      goalFrom({kind: 'app', change: 'more', name: 'Video', perDayMs: 2_700_000, beforePerDayMs: 0}),
    ).toMatchObject({kind: 'screen', title: 'Video', baseline: 45});
  });

  it('a weekday, an hour or a plan has nothing a goal could be measured by', () => {
    expect(goalFrom({kind: 'weekday', weekday: 6, perDay: 50, otherPerDay: 10})).toBeNull();
    expect(goalFrom({kind: 'hours', from: 18, to: 21, spent: 50, percent: 60})).toBeNull();
    expect(goalFrom({kind: 'during', place: 'Work', count: 5, spent: 50, percent: 60, mostly: null})).toBeNull();
    expect(goalFrom({kind: 'plans', result: 'longer', count: 3, plannedMs: 1, usedMs: 2, furthest: null})).toBeNull();
  });
});

it('a month is worth a look back with a few payments, a few timed sessions, or a week of habits', () => {
  expect(isWorthReviewing({payments: 4, entries: 4, habitDays: 6})).toBe(false);
  expect(isWorthReviewing({payments: 5, entries: 0, habitDays: 0})).toBe(true);
  expect(isWorthReviewing({payments: 0, entries: 5, habitDays: 0})).toBe(true);
  expect(isWorthReviewing({payments: 0, entries: 0, habitDays: 7})).toBe(true);
});

describe('the figures over the findings', () => {
  it('nothing recorded has no figure, not a zero', () => {
    expect(monthTotals(NOTHING, NOVEMBER)).toEqual({
      spent: null,
      spentBefore: null,
      ms: null,
      msBefore: null,
      habitPercent: null,
    });
  });

  it('what was spent less what came back, beside the month before when that one is whole', () => {
    const payments = [...calm('2026-10'), ...calm('2026-11')];
    const refunds = [paid('Groceries', 30, '2026-11-20', {categoryId: 'food'})];
    expect(monthTotals({...NOTHING, payments, refunds}, NOVEMBER)).toMatchObject({spent: 150, spentBefore: 180});
    // Records that begin late in October are no month to compare with.
    const late = [...series('Groceries', 20, 5, '2026-10-26'), ...calm('2026-11')];
    expect(monthTotals({...NOTHING, payments: late}, NOVEMBER)).toMatchObject({spent: 180, spentBefore: null});
  });

  it('the time recorded', () => {
    const entries = daily('Study', 5, '2026-11-03', '09:00', '12:00');
    expect(monthTotals({...NOTHING, entries}, NOVEMBER)).toMatchObject({ms: 15 * 3_600_000, msBefore: null});
  });
});

it('a goal for the same thing is known again: money and times alike, time and habits apart', () => {
  const seed = {kind: 'count', title: 'Taxi', categoryId: 'ride', habitId: null, baseline: 14} as const;
  const goal = {
    id: 'g1',
    userId: 'u1',
    month: '2026-12',
    kind: 'money' as const,
    direction: 'atMost' as const,
    title: 'taxi',
    categoryId: null,
    habitId: null,
    target: 50,
    baseline: 0,
    doneAt: null,
    sortOrder: 0,
  };
  expect(isGoalSet(seed, [goal])).toBe(true);
  expect(isGoalSet(seed, [])).toBe(false);
  expect(isGoalSet(seed, [{...goal, kind: 'time'}])).toBe(false);
  // "Taxi" counts "Taxi to the market" too; a goal for that one ride says nothing of the others.
  expect(isGoalSet({...seed, title: 'Taxi to the market'}, [goal])).toBe(true);
  expect(isGoalSet(seed, [{...goal, title: 'Taxi to the market'}])).toBe(false);
  // A whole category is another thing than one title in it.
  expect(isGoalSet(seed, [{...goal, title: '', categoryId: 'ride'}])).toBe(false);
  expect(isGoalSet({...seed, title: ''}, [{...goal, title: '', categoryId: 'ride'}])).toBe(true);
  expect(isGoalSet({...seed, title: ''}, [{...goal, title: '', categoryId: 'food'}])).toBe(false);
  // An app and money for something of the same name are two things; the whole phone is known again.
  const phone = {...seed, kind: 'screen', title: '', categoryId: null} as const;
  expect(isGoalSet({...phone, title: 'Taxi'}, [goal])).toBe(false);
  expect(isGoalSet(phone, [{...goal, kind: 'screen', title: ''}])).toBe(true);
  expect(isGoalSet(phone, [{...goal, kind: 'screen', title: 'Video'}])).toBe(false);
  // An app is itself only: "YouTube Music" is no part of "YouTube".
  expect(isGoalSet({...phone, title: 'YouTube'}, [{...goal, kind: 'screen', title: 'YouTube'}])).toBe(true);
  expect(isGoalSet({...phone, title: 'YouTube Music'}, [{...goal, kind: 'screen', title: 'YouTube'}])).toBe(false);
  expect(isGoalSet({...phone, title: 'YouTube'}, [{...goal, kind: 'screen', title: ''}])).toBe(false);
  const habit = {...seed, kind: 'habit', title: 'Read', habitId: 'h1'} as const;
  expect(isGoalSet(habit, [{...goal, kind: 'habit', title: 'Reading', habitId: 'h1'}])).toBe(true);
  expect(isGoalSet(habit, [{...goal, kind: 'habit', title: 'Read', habitId: 'h2'}])).toBe(false);
});
