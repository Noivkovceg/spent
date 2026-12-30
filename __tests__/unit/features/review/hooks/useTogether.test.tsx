/** The days behind a pair, by month and weekday, with the habit they are about. */
import {waitFor} from '@testing-library/react-native';
import '../../../../../src/i18n';
import {saveScreenDays} from '../../../../../src/data/services/screenTimeService';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import {useTogether} from '../../../../../src/features/review/hooks/useTogether';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
beforeEach(() => jest.useFakeTimers({now: at('2026-11-06', '12:00'), advanceTimers: true}));
afterEach(() => jest.useRealTimers());

it('keeps the sides apart in each month and weekday; a side with no days has no average', async () => {
  const {userId} = await seedAccounts();
  const day = (date: '2026-10-05' | '2026-10-06' | '2026-11-02', hours: number) => ({
    day: date,
    ms: hours * 3_600_000,
    unlocks: 1,
    spans: [],
    apps: [],
  });
  await saveScreenDays(userId, [day('2026-10-05', 2), day('2026-10-06', 4), day('2026-11-02', 6)]);
  await createTimeEntry(userId, {
    title: 'Reading',
    startAt: at('2026-10-05', '20:00'),
    endAt: at('2026-10-05', '21:00'),
  });
  const {result} = await renderHookInApp(() =>
    useTogether({
      mark: {of: 'activity', title: 'Reading'},
      measure: 'phone',
      period: {start: '2026-10-01', next: '2026-12-01'},
    }),
  );
  await waitFor(() => expect(result.current).not.toBeNull());
  const hours = 3_600_000;
  expect(result.current).toMatchObject({withIt: 2 * hours, without: 5 * hours, habitId: null});
  expect(result.current?.months).toEqual([
    expect.objectContaining({key: '2026-10', withIt: 2 * hours, without: 4 * hours}),
    expect.objectContaining({key: '2026-11', withIt: null, without: 6 * hours}),
  ]);
  expect(result.current?.weekdays[1]).toEqual({withIt: 2 * hours, without: 6 * hours});
});
