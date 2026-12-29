/** One day's screen time on Today: what is kept shows at once, and again when the phone has told more. */
import {act, waitFor} from '@testing-library/react-native';
import * as service from '../../../../../src/data/services/screenTimeService';
import type {ScreenDay} from '../../../../../src/domain/screenTime';
import type {IsoDay} from '../../../../../src/domain/types';
import {useScreenDay} from '../../../../../src/features/time/hooks/useScreenDay';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

afterEach(() => jest.restoreAllMocks());

it('shows the day as it grows, and nothing for a day not known', async () => {
  const {userId} = await seedAccounts();
  const day = (ms: number): ScreenDay => ({day: '2026-11-05', ms, unlocks: 1, spans: [], apps: []});
  await service.saveScreenDays(userId, [day(60_000)]);
  let told: () => void = () => undefined;
  const sync = jest.spyOn(service, 'syncScreenTime').mockReturnValueOnce(new Promise(resolve => (told = resolve)));
  sync.mockResolvedValue(undefined);
  let shown: IsoDay = '2026-11-05';
  const {result, rerender} = await renderHookInApp(() => useScreenDay(shown));
  await waitFor(() => expect(result.current?.ms).toBe(60_000));
  expect(sync).toHaveBeenCalledWith(userId);
  await act(async () => {
    await service.saveScreenDays(userId, [day(120_000)]);
    told();
  });
  await waitFor(() => expect(result.current?.ms).toBe(120_000));
  shown = '2026-11-04';
  await rerender(undefined);
  expect(result.current).toBeNull();
});
