/** The quiet times behind the Habits tab (Spent, stage 4): nothing is read for nobody, and answers count once. */
import {act} from '@testing-library/react-native';
import {useQuietTimes} from '../../../../../src/features/review/hooks/useQuietTimes';
import * as timeService from '../../../../../src/data/services/timeService';
import {createBlockRule} from '../../../../../src/data/services/blockService';
import {createHabit, getHabits} from '../../../../../src/data/services/habitService';
import {shiftIsoDay} from '../../../../../src/domain/dates';
import {EVERY_DAY} from '../../../../../src/domain/weekdays';
import {quietTimesDismissedPreference} from '../../../../../src/platform/quietTimesPreference';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('../../../../../src/ui/hooks/useAskForReminders', () => ({useAskForReminders: () => async () => undefined}));
jest.mock('../../../../../src/pro/producers', () => ({rerunProducers: jest.fn(async () => undefined)}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

jest.setTimeout(60_000);
const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
/** Lets the reads and writes that wait finish. */
const settle = (ms = 100) => act(() => jest.advanceTimersByTimeAsync(ms));
const TODAY = '2026-11-30';

let seed: AccountsSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: at(TODAY, '09:00'), advanceTimers: true});
  quietTimesDismissedPreference.set(null);
  seed = await seedAccounts();
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});
const open = async () => {
  const {result} = await renderHookInApp(() => useQuietTimes(minute => `${minute / 60}:00`));
  await settle();
  return result;
};

it('without a habit there is nothing to put anywhere, so the weeks are not read', async () => {
  const read = jest.spyOn(timeService, 'getEntriesIn');
  expect((await open()).current.suggestions).toEqual([]);
  expect(read).not.toHaveBeenCalled();
});

it('time that is planned is not quiet', async () => {
  // Every day is full from 7 to 18 and from 21 on: three hours are left, two of them planned.
  for (let back = 1; back <= 28; back++) {
    const day = shiftIsoDay(TODAY, -back);
    for (const [from, to] of [
      ['07:00', '18:00'],
      ['21:00', '22:00'],
    ] as const) {
      await timeService.createTimeEntry(
        seed.userId,
        {title: 'Busy', startAt: at(day, from), endAt: at(day, to)},
        at(TODAY, '09:00'),
      );
    }
  }
  const read = await createHabit(seed.userId, {title: 'Read', color: '#112233', takesMinutes: 20});
  await createBlockRule(
    seed.userId,
    {title: 'Dinner', categoryId: null, color: '#112233', days: EVERY_DAY, startMinute: 18 * 60, endMinute: 20 * 60},
    '2026-10-01',
  );
  const result = await open();
  expect(result.current.suggestions).toEqual([
    {habitId: read, title: 'Read', minutes: 20, days: EVERY_DAY, start: 20 * 60, end: 21 * 60},
  ]);
  const [suggestion] = result.current.suggestions;
  if (!suggestion) {
    throw new Error('no suggestion');
  }
  // A habit deleted meanwhile, on another screen: nothing happens.
  await act(async () => result.current.accept({...suggestion, habitId: 'gone'}));
  expect((await getHabits(seed.userId)).map(habit => habit.reminderMinute)).toEqual([null]);
  await act(async () => result.current.dismiss(suggestion));
  expect(result.current.suggestions).toEqual([]);
  expect(quietTimesDismissedPreference.get()).toBe(`${read}@1200`);
});
