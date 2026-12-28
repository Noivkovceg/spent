/** The weekly time goals over the weeks a period touches (Spent, stage 4). */
import {act} from '@testing-library/react-native';
import {useTimeGoals} from '../../../../../src/features/review/hooks/useTimeGoals';
import {createTimeGoal} from '../../../../../src/data/services/goalService';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import {periodFor} from '../../../../../src/domain/period';
import {weekStartPreference} from '../../../../../src/platform/weekStart';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
/** Lets the reads and writes that wait finish. */
const settle = (ms = 100) => act(() => jest.advanceTimersByTimeAsync(ms));

beforeEach(() => jest.useFakeTimers({now: at('2026-11-13', '12:00'), advanceTimers: true}));
afterEach(() => jest.useRealTimers());

it('whole weeks from the user’s first weekday, with the days that reach out of the month', async () => {
  weekStartPreference.set('monday');
  const {userId} = await seedAccounts();
  const {result} = await renderHookInApp(() => useTimeGoals(periodFor('2026-11')));
  await settle();
  expect(result.current).toEqual([]);
  await act(async () => {
    await createTimeEntry(
      userId,
      {title: 'Study', startAt: at('2026-10-27', '08:00'), endAt: at('2026-10-27', '10:00')},
      at('2026-11-13', '12:00'),
    );
    await createTimeGoal(userId, {title: 'Study', categoryId: null, kind: 'atLeast', minutes: 60});
  });
  await settle();
  const weeks = () => result.current?.[0]?.weeks.map(({week, minutes, standing}) => [week.start, minutes, standing]);
  expect(weeks()).toEqual([
    ['2026-10-26', 120, 'kept'],
    ['2026-11-02', 0, 'missed'],
    ['2026-11-09', 0, 'offPace'],
  ]);
  await act(async () => weekStartPreference.set('sunday'));
  await settle();
  expect(weeks()?.[0]).toEqual(['2026-11-01', 0, 'missed']);
});
