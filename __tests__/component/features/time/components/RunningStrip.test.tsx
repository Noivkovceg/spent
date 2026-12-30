/** The running timer over the tab bar of the other tabs: it is said in minutes, opens its page, and stops. */
import React from 'react';
import {Text} from 'react-native';
import {act, fireEvent, screen} from '@testing-library/react-native';
import en from '../../../../../src/i18n/locales/en.json';
import {RunningStrip} from '../../../../../src/features/time/components/RunningStrip';
import {useFollowRunningTimers} from '../../../../../src/ui/hooks/useRunningTimers';
import {getRunningEntries, startTimer, updateTimeEntry} from '../../../../../src/data/services/timeService';
import {getRunningEntry} from '../../../../harness/runningEntry';
import {HOUR_MS, MINUTE_MS} from '../../../../../src/domain/time';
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
  const [newest, ...others] = useFollowRunningTimers();
  return newest ? <RunningStrip running={[newest, ...others]} onOpen={open} /> : <Text>nothing runs</Text>;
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

it('with several it shows the one started last and how many more, and stops that one', async () => {
  await startTimer(seed.userId, {title: 'Work'}, {startAt: Date.now() - HOUR_MS});
  await startTimer(seed.userId, {title: 'Laundry'}, {startAt: Date.now() - 30 * MINUTE_MS});
  await startTimer(seed.userId, {title: 'Call'}, {startAt: Date.now() - 5 * MINUTE_MS});
  await renderInApp(<Follower />);
  expect(await screen.findByLabelText('3 timers running. Call is running, 5 min. Open it')).toBeTruthy();
  expect(screen.getByText('+2')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', {name: 'Stop Call'}));
  expect(await screen.findByLabelText('2 timers running. Laundry is running, 30 min. Open it')).toBeTruthy();
  expect((await getRunningEntries(seed.userId)).map(({title}) => title)).toEqual(['Laundry', 'Work']);
});
