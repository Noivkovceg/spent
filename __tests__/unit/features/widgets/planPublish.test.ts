/**
 * What the home-screen widgets about plans are told (Spent): one JSON snapshot after every change to the
 * tasks, the blocks of time or the diary, the language, the accent or the first day of the week. Real schema
 * and services on the LokiJS harness, the app's real English; only the native module is mocked. The widgets
 * read these very names (android boards/PlanState.kt).
 */
import {i18n} from '../../../../src/i18n';
import {startPlanWidgets} from '../../../../src/features/widgets/planPublish';
import {createBlock, createBlockRule} from '../../../../src/data/services/blockService';
import {createDiaryEntry} from '../../../../src/data/services/diaryService';
import {createTask, getTaskById, setTaskDone} from '../../../../src/data/services/taskService';
import {bitOf} from '../../../../src/domain/weekdays';
import {weekStartPreference} from '../../../../src/platform/weekStart';
import {accentPreference} from '../../../../src/ui/accentPreference';
import {ACCENTS, ACCENT_NAMES} from '../../../../src/ui/accents';
import {seedAccounts, type AccountsSeed} from '../../../harness/accountsSeed';
import * as services from '../../../harness/services';

const mockWritten: Array<[string, string]> = [];
let mockQueue: Array<{id: string}> = [];
let mockModule: object | null = null;
const mockNative = {
  write: (part: string, json: string) => mockWritten.push([part, json]),
  readTicks: () => JSON.stringify(mockQueue),
  removeTicks: (ids: string[]) => {
    mockQueue = mockQueue.filter(tick => !ids.includes(tick.id));
  },
};
jest.mock('../../../../src/native/specs/NativeBoards', () => ({
  __esModule: true,
  get default() {
    return mockModule; // read at each call, so a suite can take the module away
  },
}));
const mockRerun = jest.fn(() => Promise.resolve());
jest.mock('../../../../src/pro/producers', () => ({rerunProducers: () => mockRerun()}));

interface Item {
  task: string;
  title: string;
  color: string;
  start: number;
  end: number;
  at: string;
  done: boolean;
}
interface Snapshot {
  ready: boolean;
  tasks: Array<{id: string; title: string; day: string; at: string; starred: boolean; done: boolean}>;
  tasksMore: number;
  days: Array<{day: string; weekday: string; name: string; items: Item[]}>;
  months: Array<{key: string; name: string}>;
  marks: Record<string, Array<{title: string; color: string; done: boolean}>>;
  written: string[];
  letters: string[];
  weekStart: number;
  light: {card: string};
  words: Record<string, string> & {due: string[]};
}
const last = (): Snapshot => JSON.parse(mockWritten.at(-1)?.[1] ?? 'null') as Snapshot; // the publisher's own JSON

const TODAY = '2026-11-06' as const;
const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
let seed: AccountsSeed;
let stop: () => void = () => undefined;
beforeEach(async () => {
  jest.useFakeTimers({now: new Date(`${TODAY}T12:00:00`), advanceTimers: true});
  mockModule = mockNative;
  mockQueue = [];
  weekStartPreference.set('monday');
  seed = await seedAccounts();
  mockWritten.length = 0;
  mockRerun.mockClear();
});
afterEach(async () => {
  stop();
  accentPreference.set(ACCENT_NAMES[0]);
  weekStartPreference.set('sunday');
  await i18n.changeLanguage('en');
  jest.useRealTimers();
});
/** Past the wait that gathers a burst of changes, and the reads after it. */
const settle = async () => {
  await jest.advanceTimersByTimeAsync(1100);
  await jest.advanceTimersByTimeAsync(50);
};
const begin = async () => {
  stop = startPlanWidgets();
  await settle();
};
const make = (title: string, over: Omit<Parameters<typeof createTask>[1], 'title'> = {}) =>
  createTask(seed.userId, {title, ...over});

it('tells the tasks in the order of the app, late ones first, those done today last, steps left out', async () => {
  const party = await make('Party', {plannedDay: '2026-11-09', starred: true});
  await make('Buy balloons', {parentId: party});
  await make('Any day');
  await make('Dentist', {plannedDay: TODAY, startMinute: 14 * 60 + 30});
  await make('Late', {plannedDay: '2026-11-05'});
  const done = await make('Done');
  await setTaskDone(done, true, at(TODAY, '09:00'));
  const before = await make('Done before');
  await setTaskDone(before, true, at('2026-11-05', '09:00'));
  await begin();
  expect(mockWritten.at(-1)?.[0]).toBe('plan');
  expect(last().tasks.map(task => [task.title, task.day, task.at, task.starred, task.done])).toEqual([
    ['Late', '2026-11-05', '', false, false],
    ['Dentist', TODAY, '2:30 PM', false, false],
    ['Any day', '', '', false, false],
    ['Party', '2026-11-09', '', true, false],
    ['Done', '', '', false, true],
  ]);
  expect(last().tasksMore).toBe(0);
  expect(last().words.due.slice(0, 3)).toEqual(['Nothing due today', '1 due today', '2 due today']);
  expect(last().words).toMatchObject({tick: 'Mark {t} as done', open: 'Open {t}', more: '{n} more in Spent'});
});

it('tells the days ahead, each with its tasks and blocks by the clock', async () => {
  await make('Call', {plannedDay: TODAY});
  await make('Dentist', {plannedDay: TODAY, startMinute: 600, minutes: 45});
  await createBlockRule(
    seed.userId,
    {title: 'Work', categoryId: null, color: '#2F6FB3', days: bitOf(5), startMinute: 540, endMinute: 1020},
    TODAY,
  );
  await begin();
  const {days} = last();
  expect(days).toHaveLength(14);
  expect(days[0]).toMatchObject({day: TODAY, weekday: 'Fri'});
  expect(days[0]?.items).toEqual([
    expect.objectContaining({title: 'Call', start: 0, end: 0, at: ''}),
    {
      task: '',
      title: 'Work',
      color: '#2F6FB3',
      start: at(TODAY, '09:00'),
      end: at(TODAY, '17:00'),
      at: '9:00 AM – 5:00 PM',
      done: false,
    },
    expect.objectContaining({title: 'Dentist', start: at(TODAY, '10:00'), end: at(TODAY, '10:45'), at: '10:00 AM'}),
  ]);
  expect(days[1]?.items).toEqual([]);
  expect(days[7]?.items.map(({title}) => title)).toEqual(['Work']);
});

it('marks on the month what is special about a day, not what every week has, and only a few', async () => {
  await createBlockRule(
    seed.userId,
    {title: 'Work', categoryId: null, color: '#2F6FB3', days: bitOf(5), startMinute: 540, endMinute: 1020},
    TODAY,
  );
  await createBlock(seed.userId, {
    title: 'Concert',
    categoryId: null,
    color: '#8A4FB5',
    day: '2026-11-20',
    startAt: at('2026-11-20', '19:00'),
    endAt: at('2026-11-20', '22:00'),
  });
  for (const title of ['One', 'Two', 'Three', 'Four', 'Five']) {
    await make(title, {plannedDay: '2026-12-24'});
  }
  await begin();
  const {months, marks} = last();
  expect(months.map(({key}) => key)).toEqual([
    '2026-09',
    '2026-10',
    '2026-11',
    '2026-12',
    '2027-01',
    '2027-02',
    '2027-03',
  ]);
  expect(months[2]?.name).toBe('November 2026');
  expect(marks['2026-11-20']).toEqual([{title: 'Concert', color: '#8A4FB5', done: false}]);
  expect(marks['2026-12-24']).toHaveLength(4);
  expect(marks[TODAY]).toBeUndefined();
});

it('tells on which days something was written, and nothing of what', async () => {
  await createDiaryEntry(seed.userId, {day: TODAY, title: 'A secret', body: 'Nobody may read this'});
  await createDiaryEntry(seed.userId, {day: TODAY, body: 'More of it'});
  await begin();
  expect(last().written).toEqual([TODAY]);
  expect(mockWritten.at(-1)?.[1]).not.toMatch(/secret|Nobody|More of it/);
});

it('sends a new one when the accent, the first day of the week or the language changes', async () => {
  await begin();
  expect(last()).toMatchObject({ready: true, weekStart: 1, light: {card: ACCENTS.green.light.hero}});
  expect(last().letters).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S']);
  weekStartPreference.set('sunday');
  accentPreference.set('violet');
  await settle();
  expect(last()).toMatchObject({weekStart: 0, light: {card: ACCENTS.violet.light.hero}});
  expect(last().letters).toEqual(['S', 'M', 'T', 'W', 'T', 'F', 'S']);
  i18n.addResourceBundle('xx', 'translation', {tasks: {title: 'Tareas'}});
  await i18n.changeLanguage('xx');
  await settle();
  expect(last().words['tasks']).toBe('Tareas');
});

it('saves what was ticked on the home screen first, and sees to its reminders', async () => {
  const task = await make('Dentist', {plannedDay: TODAY});
  const tick = {id: 'a', taskId: task, done: true, at: at(TODAY, '11:00')};
  mockQueue = [tick];
  await begin();
  expect(await getTaskById(task)).toMatchObject({doneAt: at(TODAY, '11:00')});
  expect(last().tasks).toEqual([expect.objectContaining({title: 'Dentist', done: true})]);
  expect(mockRerun).toHaveBeenCalledTimes(1);
});

it('holds only so many tasks, and says how many there are besides', async () => {
  for (let i = 0; i < 53; i += 1) {
    await make(`Task ${i}`);
  }
  await begin();
  expect(last().tasks).toHaveLength(50);
  expect(last().tasksMore).toBe(3);
});

it('is not ready before there is a user', async () => {
  await services.deleteAllData();
  await begin();
  expect(last()).toMatchObject({ready: false, tasks: [], written: [], marks: {}});
});

it('does nothing where there are no such widgets, and keeps the last one when it cannot be written', async () => {
  mockModule = null;
  await begin();
  expect(mockWritten).toEqual([]);
  mockModule = mockNative;
  await begin();
  const count = mockWritten.length;
  mockModule = {
    ...mockNative,
    write: () => {
      throw new Error('no room');
    },
  };
  await make('Dentist');
  await settle();
  expect(mockWritten).toHaveLength(count);
});
