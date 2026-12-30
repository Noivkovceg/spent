/** What the calendar writes itself: once for two taps in one frame, and a failure is said. */
import {act} from '@testing-library/react-native';
import {useCalendarActions, ideaTitle} from '../../../../../src/features/calendar/hooks/useCalendarActions';
import {createHabit, getHabits} from '../../../../../src/data/services/habitService';
import * as tasks from '../../../../../src/data/services/taskService';
import {getRunningEntries} from '../../../../../src/data/services/timeService';
import type {FreeTimeIdea} from '../../../../../src/domain/freeTime';
import {MINUTE_MS} from '../../../../../src/domain/time';
import {dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {TODAY, at, calendarEnglish, seedCalendar} from '../../../../harness/calendarSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('../../../../../src/ui/context/DialogContext', () =>
  require('../../../../harness/mocks/dialogs').dialogContextMock(),
);

beforeEach(() => {
  jest.useFakeTimers({now: at('19:00'), advanceTimers: true});
  setMockUses24HourClock(true);
  setMockTranslations(calendarEnglish());
});
afterEach(() => {
  jest.restoreAllMocks();
  resetLocalizeMock();
  setMockTranslations({});
  jest.useRealTimers();
});
beforeEach(resetDialogs);

const setUp = async () => {
  const {userId, snacks, plan} = await seedCalendar();
  await createHabit(userId, {
    title: 'Read',
    color: '#4588BB',
    categoryId: snacks,
    timerTitle: 'Reading',
    takesMinutes: 25,
  });
  const [habit] = await getHabits(userId);
  if (!habit) {
    throw new Error('no habit');
  }
  const idea: FreeTimeIdea = {kind: 'habit', habit, ms: 25 * MINUTE_MS};
  const {result} = await renderHookInApp(() => useCalendarActions());
  return {userId, snacks, plan, idea, actions: result.current};
};

it('two taps plan an idea once, with its category and length', async () => {
  const {userId, snacks, idea, actions} = await setUp();
  expect(ideaTitle(idea)).toBe('Read');
  await act(async () => {
    await Promise.all([actions.planIdea(idea, TODAY, at('20:45')), actions.planIdea(idea, TODAY, at('20:45'))]);
  });
  expect(await tasks.getTasksPlanned(userId, TODAY, TODAY)).toEqual([
    expect.objectContaining({title: 'Read', categoryId: snacks, startMinute: 1245, minutes: 25}),
  ]);
});

it('a habit is timed under the name its timer has; a task under its own', async () => {
  const {userId, plan, idea, actions} = await setUp();
  await act(async () => actions.startIdea(idea));
  expect(await getRunningEntries(userId)).toEqual([expect.objectContaining({title: 'Reading'})]);
  const task = await tasks.getTaskById(await plan(userId, {title: 'Sort photos'}));
  if (!task) {
    throw new Error('no task');
  }
  await act(async () => actions.startIdea({kind: 'task', task, ms: MINUTE_MS}));
  // Started beside the habit, which runs on.
  expect(await getRunningEntries(userId)).toEqual([
    expect.objectContaining({taskId: task.id}),
    expect.objectContaining({title: 'Reading'}),
  ]);
});

it('says when nothing was saved, and the next tap works again', async () => {
  const {userId, idea, actions} = await setUp();
  jest.spyOn(tasks, 'createTask').mockRejectedValueOnce(new Error('disk full'));
  await act(async () => actions.planIdea(idea, TODAY, at('20:45')));
  expect(dialogsSaid()).toEqual([expect.stringContaining("This couldn't be saved.")]);
  await act(async () => actions.planIdea(idea, TODAY, at('20:45')));
  expect(await tasks.getTasksPlanned(userId, TODAY, TODAY)).toHaveLength(1);
});
