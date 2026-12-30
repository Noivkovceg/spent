/**
 * The form of a stretch of time (Spent, stage 1): both times typed as they are said ("23:00 to
 * 00:30"), no impossible time saved, the words and their task kept in step, one entry per Save.
 */
import {act, waitFor} from '@testing-library/react-native';
import {useTimeEntryForm} from '../../../../../src/features/time/hooks/useTimeEntryForm';
import {database} from '../../../../../src/data/database/database';
import {createTask, deleteTask} from '../../../../../src/data/services/taskService';
import {
  createTimeEntry,
  getEntriesIn,
  getTimeEntryById,
  startTimer,
  stopTimer,
} from '../../../../../src/data/services/timeService';
import {goBack} from '../../../../../src/platform/navigationUtils';
import {DAY_MS, MINUTE_MS} from '../../../../../src/domain/time';
import type {IsoDay} from '../../../../../src/domain/types';
import {answerNextDialog, dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('../../../../../src/ui/context/DialogContext', () =>
  require('../../../../harness/mocks/dialogs').dialogContextMock(),
);
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

const TODAY = '2026-11-06';
const YESTERDAY = '2026-11-05';
const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();

let seed: AccountsSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: at(TODAY, '12:00'), advanceTimers: true});
  resetDialogs();
  jest.mocked(goBack).mockClear();
  seed = await seedAccounts();
});
afterEach(() => jest.useRealTimers());

const stored = () => getEntriesIn(seed.userId, {start: at('2026-10-01', '00:00'), end: at('2026-12-01', '00:00')});
const add = async (day: IsoDay = TODAY) => (await renderHookInApp(() => useTimeEntryForm(null, day))).result;
const edit = async (id: string) => {
  const entry = await getTimeEntryById(id);
  return (await renderHookInApp(() => useTimeEntryForm(entry, TODAY))).result;
};

describe('the times', () => {
  it('open on the last hour today, and on noon to one on a day gone by', async () => {
    expect((await add()).current.times).toEqual({startAt: at(TODAY, '11:00'), endAt: at(TODAY, '12:00')});
    expect((await add(YESTERDAY)).current.times).toEqual({
      startAt: at(YESTERDAY, '12:00'),
      endAt: at(YESTERDAY, '13:00'),
    });
  });

  it('an end earlier than the start is the next day, when that has already happened', async () => {
    const form = await add(YESTERDAY);
    await act(async () => form.current.setStartAt(at(YESTERDAY, '23:00')));
    await act(async () => form.current.setEndAt(at(YESTERDAY, '00:30')));
    expect(form.current.times.endAt).toBe(at(TODAY, '00:30'));
    expect(form.current.timeError).toBeUndefined();
  });

  it('an end earlier than the start stays wrong when the next day has not come, and is not saved', async () => {
    const form = await add();
    await act(async () => form.current.setEndAt(at(TODAY, '10:30')));
    expect(form.current.timeError).toBe('time.endBeforeStart');
    await act(() => form.current.save());
    expect(await stored()).toEqual([]);
    expect(goBack).not.toHaveBeenCalled();
  });

  it('a time to come and a stretch over seven days are refused in their own words', async () => {
    const form = await add();
    await act(async () => form.current.setEndAt(at(TODAY, '15:00')));
    expect(form.current.timeError).toBe('time.inFuture');
    await act(async () => form.current.setEndAt(at(TODAY, '12:00')));
    await act(async () => form.current.setStartAt(at(TODAY, '12:00') - 8 * DAY_MS));
    expect(form.current.timeError).toBe('time.tooLong');
  });
});

describe('the words', () => {
  it('typing other words drops the task; picking it from the suggestions brings it back with its category', async () => {
    const taskId = await createTask(seed.userId, {title: 'Write report', categoryId: seed.snacks});
    const id = await startTimer(seed.userId, {taskId});
    const form = await edit(id);
    expect(form.current.taskId).toBe(taskId);
    await act(async () => form.current.setTitle('Repo'));
    expect(form.current.taskId).toBeNull();
    await waitFor(() => expect(form.current.suggestions.map(item => item.title)).toEqual(['Write report']));
    await act(async () => form.current.pickSuggestion(form.current.suggestions[0]!));
    expect(form.current).toMatchObject({title: 'Write report', taskId});
    expect(form.current.category.categoryId).toBe(seed.snacks);
  });

  it('offers the tasks that are due, then what was done lately, then the other tasks, each once', async () => {
    await createTask(seed.userId, {title: 'Dentist', plannedDay: '2030-01-01'});
    const laundry = await createTask(seed.userId, {title: 'Laundry', plannedDay: TODAY});
    for (const [title, clock] of [
      ['Walk', '08:00'],
      ['laundry', '09:00'],
      ['Cooking', '10:00'],
    ] as const) {
      const startAt = at(TODAY, clock);
      await createTimeEntry(seed.userId, {title, startAt, endAt: startAt + 1000});
    }
    const form = await add();
    await waitFor(() =>
      expect(form.current.suggestions.map(item => item.title)).toEqual(['Laundry', 'Cooking', 'Walk', 'Dentist']),
    );
    expect(form.current.suggestions[0]).toMatchObject({taskId: laundry});
  });

  it('a pause in typing fills in the category the same words had last time', async () => {
    const startAt = at(TODAY, '08:00');
    await createTimeEntry(seed.userId, {title: 'Lunch', categoryId: seed.snacks, startAt, endAt: startAt + 1000});
    const form = await add();
    await act(async () => form.current.setTitle('lunch'));
    await waitFor(() => expect(form.current.category).toMatchObject({categoryId: seed.snacks, fromHistory: true}));
  });

  // An entry saved with no category stays so until the user changes it: opening it is not a change.
  it('opening a named entry with no category changes nothing', async () => {
    const startAt = at(TODAY, '08:00');
    await createTimeEntry(seed.userId, {title: 'Lunch', categoryId: seed.snacks, startAt, endAt: startAt + 1000});
    const plain = await createTimeEntry(seed.userId, {title: 'Lunch', startAt: startAt + 5000, endAt: startAt + 9000});
    const form = await edit(plain);
    await act(() => new Promise<void>(resolve => setTimeout(resolve, 600))); // past the pause that looks words up
    expect(form.current.category).toMatchObject({categoryId: null, fromHistory: false});
  });
});

describe('Save and Delete', () => {
  it('two quick taps on Save make one entry', async () => {
    const form = await add();
    await act(async () => form.current.setTitle('  Walk '));
    await act(async () => {
      await Promise.all([form.current.save(), form.current.save()]);
    });
    expect(await stored()).toEqual([
      expect.objectContaining({title: 'Walk', taskId: null, startAt: at(TODAY, '11:00'), endAt: at(TODAY, '12:00')}),
    ]);
    expect(goBack).toHaveBeenCalledTimes(1);
  });

  it('naming a running timer leaves it running; Stop now ends it', async () => {
    const id = await startTimer(seed.userId, {}, {startAt: at(TODAY, '11:30')});
    const naming = await edit(id);
    await act(async () => naming.current.setTitle('Walk'));
    await act(() => naming.current.save());
    expect(await getTimeEntryById(id)).toMatchObject({title: 'Walk', endAt: null});

    const ending = await edit(id);
    await act(async () => ending.current.stopNow());
    await act(() => ending.current.save());
    const {endAt} = (await getTimeEntryById(id)) ?? {};
    expect(Math.abs((endAt ?? 0) - Date.now())).toBeLessThan(10_000);
  });

  it('a save that fails is told, keeps the form open and can be tried again', async () => {
    const taskId = await createTask(seed.userId, {title: 'Report'});
    const form = await add();
    await waitFor(() => expect(form.current.suggestions).toHaveLength(1));
    await act(async () => form.current.pickSuggestion(form.current.suggestions[0]!));
    await act(() => deleteTask(taskId)); // gone meanwhile: the write is refused
    await act(() => form.current.save());
    expect(dialogsSaid()).toEqual(['error: time.saveFailed']);
    expect(goBack).not.toHaveBeenCalled();
    await act(async () => form.current.setTitle('Report'));
    await act(() => form.current.save());
    expect(await stored()).toHaveLength(1);
  });

  it('Delete leaves the page at once, and the time goes when it is no longer to be undone', async () => {
    const startAt = at(TODAY, '08:00');
    const id = await createTimeEntry(seed.userId, {title: 'Walk', startAt, endAt: startAt + 1000});
    const form = await edit(id);
    await act(() => form.current.remove());
    expect(goBack).toHaveBeenCalledTimes(1);
    expect(await stored()).toHaveLength(1);
    await act(() => jest.advanceTimersByTimeAsync(20_000));
    expect(await stored()).toEqual([]);
    expect(dialogsSaid()).toEqual([]);
  });
});

describe('going on with one that was stopped', () => {
  const stopped = async (minutesAgo: number) => {
    const id = await startTimer(seed.userId, {title: 'Walk'}, {startAt: at(TODAY, '11:00')});
    await stopTimer(seed.userId, Date.now() - minutesAgo * MINUTE_MS);
    return id;
  };

  it('just now, nothing is asked: it never stopped, and what was typed is kept', async () => {
    const id = await stopped(1);
    const form = await edit(id);
    await act(async () => form.current.setTitle('Long walk'));
    await act(async () => form.current.setStartAt(at(TODAY, '10:45')));
    await act(() => form.current.goOn());
    expect(dialogsSaid()).toEqual([]);
    expect(await stored()).toMatchObject([{id, title: 'Long walk', startAt: at(TODAY, '10:45'), endAt: null}]);
    expect(goBack).toHaveBeenCalledTimes(1);
  });

  it('a while ago, it asks whether that time counts', async () => {
    const id = await stopped(30);
    const form = await edit(id);
    answerNextDialog('dismissed');
    await act(() => form.current.goOn());
    expect(dialogsSaid()).toEqual(['info: time.goOnAsk']);
    expect(await stored()).toMatchObject([{id, endAt: at(TODAY, '11:30')}]);
    expect(goBack).not.toHaveBeenCalled();

    answerNextDialog(false); // from now
    await act(() => form.current.goOn());
    const [first, second] = await stored();
    expect(first).toMatchObject({id, startAt: at(TODAY, '11:00')});
    expect(Math.abs((first?.endAt ?? 0) - at(TODAY, '11:30'))).toBeLessThan(10_000);
    expect(second).toMatchObject({title: 'Walk', endAt: null});
    expect(goBack).toHaveBeenCalledTimes(1);
  });

  it('that cannot be saved is told, and the page stays', async () => {
    const form = await edit(await stopped(1));
    jest.spyOn(database, 'write').mockRejectedValueOnce(new Error('disk full'));
    await act(() => form.current.goOn());
    expect(dialogsSaid()).toEqual(['error: time.saveFailed']);
    expect(goBack).not.toHaveBeenCalled();
    jest.restoreAllMocks();
  });
});
