/** One day out of the rows read for many: what stands at a time, what does not, and what it came to. */
import {calendarDay, type CalendarRows} from '../../../src/domain/calendarDay';
import {HOUR_MS, MINUTE_MS, PLAIN_TASK_PLAN, type TaskData, type TimeEntryData} from '../../../src/domain/time';
import type {IsoDay} from '../../../src/domain/types';
import {WORK_DAYS} from '../../../src/domain/weekdays';
import {diaryEntry} from '../../harness/diaryEntry';

const DAY = '2026-10-05' as const; // a Monday
const at = (clock: string, day: IsoDay = DAY): number => new Date(`${day}T${clock}:00`).getTime();
const NOW = at('15:00');

const entry = (id: string, startAt: number, endAt: number | null, taskId: string | null = null): TimeEntryData => ({
  id,
  userId: 'u1',
  taskId,
  title: id,
  categoryId: null,
  startAt,
  endAt,
});
const task = (id: string, over: Partial<TaskData> = {}): TaskData => ({
  ...PLAIN_TASK_PLAN,
  id,
  userId: 'u1',
  title: id,
  note: '',
  categoryId: null,
  plannedDay: DAY,
  doneAt: null,
  sortOrder: 0,
  ...over,
});
const work = {
  id: 'work',
  userId: 'u1',
  title: 'Work',
  categoryId: null,
  color: '#4588BB',
  days: WORK_DAYS,
  startMinute: 540,
  endMinute: 1080,
  fromDay: '2026-01-01',
  untilDay: null,
} as const;
const rows = (over: Partial<CalendarRows> = {}): CalendarRows => ({
  rules: [],
  blocks: [],
  entries: [],
  tasks: [],
  expenses: [],
  refunds: [],
  diary: [],
  ...over,
});
const day = (over: Partial<CalendarRows>, now = NOW) => calendarDay(rows(over), DAY, now);
const keys = (things: ReadonlyArray<{key: string}>) => things.map(thing => thing.key);

it('takes the time of this day only, and counts two things at once a single time', () => {
  const picture = day({
    entries: [
      entry('night', at('23:00', '2026-10-04'), at('01:00')),
      entry('report', at('09:00'), at('11:00')),
      entry('call', at('10:00'), at('10:30')),
      entry('other day', at('09:00', '2026-10-06'), at('10:00', '2026-10-06')),
      entry('ended at midnight', at('22:00', '2026-10-04'), at('00:00')),
    ],
  });
  expect(keys(picture.done)).toEqual(['entry night', 'entry report', 'entry call']);
  expect(picture.timedMs).toBe(3 * HOUR_MS);
});

it('shows a timer up to now, and one started this very moment', () => {
  const picture = day({entries: [entry('running', at('14:00'), null), entry('new', NOW, null)]});
  expect(picture.done.map(({key, start, end}) => [key, end - start])).toEqual([
    ['entry running', HOUR_MS],
    ['entry new', 0],
  ]);
});

it('puts a task at its time, half an hour long when nobody said; one timed already is no open plan', () => {
  const picture = day({
    tasks: [
      task('dentist', {startMinute: 600, minutes: 45}),
      task('invoice', {startMinute: 720}),
      task('present'),
      task('step', {startMinute: 700, parentId: 'invoice'}),
      task('tomorrow', {startMinute: 700, plannedDay: '2026-10-06'}),
    ],
    entries: [entry('there', at('10:05'), at('10:40'), 'dentist')],
  });
  expect(picture.plans.map(({key, start, end}) => [key, start, end])).toEqual([
    ['task dentist', at('10:00'), at('10:45')],
    ['task invoice', at('12:00'), at('12:30')],
  ]);
  expect(keys(picture.open)).toEqual(['task invoice']);
  expect(picture.untimed.map(one => one.id)).toEqual(['present']);
});

it('has the money at its time, counts payments that name none, and takes off what came back', () => {
  const paid = (id: string, amount: number, date: string) => ({id, title: id, amount, date});
  const picture = day({
    expenses: [paid('taxi', 200, `${DAY}T08:20:00`), paid('lunch', 300, DAY), paid('other', 50, '2026-10-06T08:20:00')],
    refunds: [
      {date: `${DAY}T12:00:00`, amount: 80},
      {date: '2026-10-06T12:00:00', amount: 10},
    ],
  });
  expect(picture.payments).toEqual([{id: 'taxi', title: 'taxi', amount: 200, at: at('08:20')}]);
  expect(picture.timeless).toBe(1);
  expect(picture.spent).toBe(420);
});

it('keeps the ordinary blocks beside the ones that really were', () => {
  const picture = day({
    rules: [work],
    blocks: [
      {
        id: 'b1',
        userId: 'u1',
        ruleId: 'work',
        title: 'Work',
        categoryId: null,
        color: '#4588BB',
        day: DAY,
        startAt: at('10:00'),
        endAt: at('17:00'),
        skipped: false,
      },
    ],
  });
  expect(picture.usual.map(block => [block.start, block.end])).toEqual([[at('09:00'), at('18:00')]]);
  expect(picture.blocks.map(block => [block.start, block.end])).toEqual([[at('10:00'), at('17:00')]]);
  expect((picture.blocks[0]?.end ?? 0) - (picture.blocks[0]?.start ?? 0)).toBe(420 * MINUTE_MS);
});

it('has what was written about that day alone, also what was put away since', () => {
  const picture = day({
    diary: [
      diaryEntry({id: 'morning', day: DAY}),
      diaryEntry({id: 'put away', day: DAY, archivedAt: NOW}),
      diaryEntry({id: 'before', day: '2026-10-04'}),
    ],
  });
  expect(picture.diary.map(({id}) => id)).toEqual(['morning', 'put away']);
});
