/** The days the phone's use is known for, only while they are wanted. Real LokiJS database. */
import {waitFor} from '@testing-library/react-native';
import * as phone from '../../../../src/data/screenTime';
import {saveScreenDays} from '../../../../src/data/services/screenTimeService';
import type {IsoDay} from '../../../../src/domain/types';
import type {Period} from '../../../../src/domain/period';
import {useScreenDays} from '../../../../src/ui/hooks/useScreenDays';
import {seedAccounts, type AccountsSeed} from '../../../harness/accountsSeed';
import {renderHookInApp} from '../../../harness/render';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../harness/mocks/focusEffect'),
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

const WEEK: Period = {start: '2026-11-01', next: '2026-11-08'};

it('has them by their day, and none while they are switched off', async () => {
  jest.spyOn(phone, 'screenTimeAllowed').mockResolvedValue(false);
  await saveScreenDays(seed.userId, [chatOn('2026-11-03')]);
  const on = await renderHookInApp(() => useScreenDays(WEEK, true));
  await waitFor(() => expect([...on.result.current.keys()]).toEqual(['2026-11-03']));
  const off = await renderHookInApp(() => useScreenDays(WEEK, false));
  expect(off.result.current.size).toBe(0);
});
