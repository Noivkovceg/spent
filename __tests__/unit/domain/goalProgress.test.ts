/** How a goal is going (Spent, stage 4): what belongs to it, whether its pace is enough, and what a new one starts from. */
import {
  goalSaving,
  goalValue,
  goalWeeks,
  isAbout,
  monthGoalStanding,
  passedOf,
  standingOf,
  startingTarget,
  subjectFacts,
  weeksOver,
  windowOf,
} from '../../../src/domain/goalProgress';
import {periodFor} from '../../../src/domain/period';
import type {TimeEntryData} from '../../../src/domain/time';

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
  expect(standingOf(least, 290, 0.5)).toBe('offPace');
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
    {week: weeks[0], minutes: 150, standing: 'kept'},
    {week: weeks[1], minutes: 30, standing: 'offPace'},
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
