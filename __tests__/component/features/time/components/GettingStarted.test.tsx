/** The first steps on Today: each goes once it was done, and the card with the last, or when put away. */
import React from 'react';
import {fireEvent, screen, waitFor} from '@testing-library/react-native';
import {GettingStarted} from '../../../../../src/features/time/components/GettingStarted';
import {createExpense} from '../../../../../src/data/services/expenseService';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import {gettingStartedHiddenPreference} from '../../../../../src/platform/gettingStarted';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));

let seed: AccountsSeed;
beforeEach(async () => {
  gettingStartedHiddenPreference.set(false);
  jest.mocked(navigate).mockClear();
  seed = await seedAccounts();
});

it('offers what was not tried yet, and opens each', async () => {
  const now = Date.now();
  await createTimeEntry(seed.userId, {title: 'Walk', startAt: now - 3_600_000, endAt: now - 60_000});
  await renderInApp(<GettingStarted onStartTimer={jest.fn()} />);
  await fireEvent.press(await screen.findByTestId('first-week'));
  expect(navigate).toHaveBeenLastCalledWith('WeekPlanScreen');
  await fireEvent.press(screen.getByTestId('first-habit'));
  expect(navigate).toHaveBeenLastCalledWith('HabitFormScreen', {});
  expect(screen.queryByTestId('first-timed')).toBeNull();
  // One is done while the card is up.
  expect(screen.getByTestId('first-spent')).toBeTruthy();
  await createExpense(seed.userId, 'Tea', 5, '', seed.snacks, '2026-01-01T10:00:00');
  await waitFor(() => expect(screen.queryByTestId('first-spent')).toBeNull());
});

it('starts the timer from its first step, and goes for good when put away', async () => {
  const start = jest.fn();
  await renderInApp(<GettingStarted onStartTimer={start} />);
  await fireEvent.press(await screen.findByTestId('first-timed'));
  expect(start.mock.calls).toEqual([[]]);
  await fireEvent.press(screen.getByTestId('first-hide'));
  expect(screen.queryByTestId('first-timed')).toBeNull();
  expect(gettingStartedHiddenPreference.get()).toBe(true);
});
