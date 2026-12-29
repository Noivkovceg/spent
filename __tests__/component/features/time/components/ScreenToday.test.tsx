/** The day's screen time on Today: one line that opens the Phone page, and nothing where nothing is known. */
import React from 'react';
import {act, fireEvent, screen} from '@testing-library/react-native';
import '../../../../../src/i18n';
import {saveScreenDays} from '../../../../../src/data/services/screenTimeService';
import {MINUTE_MS} from '../../../../../src/domain/time';
import {ScreenToday} from '../../../../../src/features/time/components/ScreenToday';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';

jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

beforeEach(() => jest.useFakeTimers({advanceTimers: true}));
afterEach(() => jest.useRealTimers());

it('names the two apps that took the most', async () => {
  const {userId} = await seedAccounts();
  const app = (name: string, minutes: number) => ({app: name, name, ms: minutes * MINUTE_MS, opens: 1});
  await saveScreenDays(userId, [
    {
      day: '2026-11-05',
      ms: 75 * MINUTE_MS,
      unlocks: 3,
      spans: [],
      apps: [app('Chat', 40), app('Video', 25), app('Maps', 10)],
    },
  ]);
  await renderInApp(<ScreenToday day="2026-11-05" isToday={false} />);
  await act(() => jest.advanceTimersByTimeAsync(200));
  const line = screen.getByLabelText('On the phone that day, Chat 40 min · Video 25 min, 1 h 15 min');
  await fireEvent.press(line);
  expect(navigate).toHaveBeenLastCalledWith('TabStack', {screen: 'ReportsScreen', params: {view: 'phone'}});
});

it('is not there for a day nothing is known about', async () => {
  await seedAccounts();
  await renderInApp(<ScreenToday day="2026-11-05" isToday />);
  await act(() => jest.advanceTimersByTimeAsync(200));
  expect(screen.queryByTestId('day-screen-time')).toBeNull();
});
