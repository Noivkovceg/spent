/** One app over the week on show. Real LokiJS database. */
import {waitFor} from '@testing-library/react-native';
import * as phone from '../../../../../src/data/screenTime';
import {saveScreenDays} from '../../../../../src/data/services/screenTimeService';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import type {IsoDay} from '../../../../../src/domain/types';
import {useAppDetail} from '../../../../../src/features/time/hooks/useAppDetail';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const chatOn = (day: IsoDay) => {
  const span = {start: at(day, '09:00'), end: at(day, '10:00')};
  return {
    day,
    ms: 3_600_000,
    unlocks: 5,
    spans: [span],
    apps: [{app: 'chat', name: 'Chat', ms: 3_600_000, opens: 2, spans: [span]}],
  };
};

let seed: AccountsSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: new Date('2026-11-06T12:00:00'), advanceTimers: true});
  seed = await seedAccounts();
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

it('reads its days and what was timed meanwhile', async () => {
  jest.spyOn(phone, 'screenTimeAllowed').mockResolvedValue(false);
  await saveScreenDays(seed.userId, [chatOn('2026-11-03'), chatOn('2026-11-04')]);
  await createTimeEntry(seed.userId, {
    title: 'Study',
    startAt: at('2026-11-03', '08:30'),
    endAt: at('2026-11-03', '09:30'),
  });
  const {result} = await renderHookInApp(() => useAppDetail('chat', 'Chat'));
  await waitFor(() => expect(result.current.detail?.ms).toBe(7_200_000));
  expect(result.current.detail?.beside.map(({title, ms}) => [title, ms])).toEqual([
    ['Study', 1_800_000],
    ['', 5_400_000],
  ]);
});
