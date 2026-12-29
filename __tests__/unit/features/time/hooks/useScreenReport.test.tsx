/** The Phone page's figures: the phone is asked the moment it is allowed, and one week never shows as another. */
import {act, waitFor} from '@testing-library/react-native';
import * as phone from '../../../../../src/data/screenTime';
import * as service from '../../../../../src/data/services/screenTimeService';
import type {ScreenDay} from '../../../../../src/domain/screenTime';
import type {IsoDay} from '../../../../../src/domain/types';
import {useScreenReport} from '../../../../../src/features/time/hooks/useScreenReport';
import {weekStartPreference} from '../../../../../src/platform/weekStart';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

const day = (of: IsoDay, minutes: number): ScreenDay => ({
  day: of,
  ms: minutes * 60_000,
  unlocks: 1,
  spans: [],
  apps: [],
});
let weekStart: ReturnType<typeof weekStartPreference.get>;
beforeEach(() => {
  jest.useFakeTimers({now: new Date(2026, 10, 6, 12), advanceTimers: true}); // a Friday
  weekStart = weekStartPreference.get();
  weekStartPreference.set('monday');
});
afterEach(() => {
  jest.restoreAllMocks();
  weekStartPreference.set(weekStart);
  jest.useRealTimers();
});

it('reads its own week, and whether any day was ever kept', async () => {
  const {userId} = await seedAccounts();
  jest.spyOn(phone, 'screenTimeAllowed').mockResolvedValue(true);
  const sync = jest.spyOn(service, 'syncScreenTime').mockResolvedValue(undefined);
  await service.saveScreenDays(userId, [day('2026-11-03', 30), day('2026-10-27', 90)]);
  const {result} = await renderHookInApp(() => useScreenReport());
  await waitFor(() => expect(result.current.read?.report.perDayMs).toBe(30 * 60_000));
  expect(result.current.allowed).toBe(true);
  expect(sync).toHaveBeenCalledWith(userId);
  await act(async () => result.current.shift(-1));
  // Never this week's figure under the last one's name.
  expect(result.current.read?.report.perDayMs ?? null).not.toBe(30 * 60_000);
  await waitFor(() => expect(result.current.read?.report.perDayMs).toBe(90 * 60_000));
  await act(async () => result.current.shift(-1));
  await waitFor(() => expect(result.current.read).toMatchObject({days: [], ever: true}));
});
