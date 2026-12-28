/** The running timer over the tab bar of the other tabs: it is said in minutes, opens its page, and stops. */
import React from 'react';
import {Text} from 'react-native';
import {act, fireEvent, screen} from '@testing-library/react-native';
import en from '../../../../../src/i18n/locales/en.json';
import {RunningStrip} from '../../../../../src/features/time/components/RunningStrip';
import {useFollowRunningTimer} from '../../../../../src/ui/hooks/useRunningTimer';
import {getRunningEntry, startTimer, updateTimeEntry} from '../../../../../src/data/services/timeService';
import {HOUR_MS} from '../../../../../src/domain/time';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

const open = jest.fn();
/** As the navigator does: it follows the timer and shows the strip only while one runs. */
const Follower = () => {
  const running = useFollowRunningTimer();
  return running ? <RunningStrip entry={running} onOpen={open} /> : <Text>nothing runs</Text>;
};

let seed: AccountsSeed;
beforeEach(async () => {
  setMockTranslations(Object.fromEntries(Object.entries(en.time).map(([key, text]) => [`time.${key}`, text])));
  seed = await seedAccounts();
});
afterEach(() => setMockTranslations({}));

it('comes with a timer, follows its name, opens it, and goes when it is stopped', async () => {
  await renderInApp(<Follower />);
  expect(await screen.findByText('nothing runs')).toBeTruthy();
  let id = '';
  await act(async () => {
    id = await startTimer(seed.userId, {}, {startAt: Date.now() - HOUR_MS});
  });
  expect(await screen.findByLabelText('No name yet is running, 1 h. Open it')).toBeTruthy();
  await act(() => updateTimeEntry(id, {title: 'Report'}));
  await fireEvent.press(await screen.findByLabelText('Report is running, 1 h. Open it'));
  expect(open).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByRole('button', {name: 'Stop Report'}));
  expect(await screen.findByText('nothing runs')).toBeTruthy();
  expect(await getRunningEntry(seed.userId)).toBeNull();
});
