/** The form behind a weekly time goal (Spent, stage 4). */
import {act} from '@testing-library/react-native';
import {useTimeGoalForm} from '../../../../../src/features/review/hooks/useTimeGoalForm';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import {getTimeGoals} from '../../../../../src/data/services/goalService';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
/** Lets the reads and writes that wait finish. */
const settle = (ms = 100) => act(() => jest.advanceTimersByTimeAsync(ms));

let seed: AccountsSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: at('2026-12-02', '09:00'), advanceTimers: true});
  seed = await seedAccounts();
});
afterEach(() => jest.useRealTimers());

const open = async () => {
  const {result} = await renderHookInApp(() => useTimeGoalForm(null));
  await settle();
  return result;
};

it('goes by whole weeks up to yesterday; today is not over', async () => {
  const timed = (day: string, hours: number) =>
    createTimeEntry(
      seed.userId,
      {title: 'Study', startAt: at(day, '00:00'), endAt: at(day, '00:00') + hours * 3_600_000},
      at('2026-12-02', '09:00'),
    );
  await timed('2026-12-02', 8);
  await timed('2026-12-01', 6);
  await timed('2026-11-04', 6);
  await timed('2026-11-03', 10);
  const form = await open();
  expect(form.current.lately).toBeNull();
  await act(async () => form.current.setTitle('study'));
  expect(form.current).toMatchObject({lately: 180, minutes: 240, chosenMinutes: null});
});

it('no more hours than a week has', async () => {
  const form = await open();
  await act(async () => form.current.setTitle('Sleep'));
  for (let i = 0; i < 50; i++) {
    await act(async () => form.current.step(1));
  }
  expect(form.current.minutes).toBe(168 * 60);
});

it('is not saved while it is about nothing, and once for two taps', async () => {
  const form = await open();
  await act(async () => form.current.save());
  await act(async () => form.current.remove());
  expect(await getTimeGoals(seed.userId)).toEqual([]);
  await act(async () => form.current.setTitle('Study'));
  await act(async () => {
    await Promise.all([form.current.save(), form.current.save()]);
  });
  expect(await getTimeGoals(seed.userId)).toHaveLength(1);
});
