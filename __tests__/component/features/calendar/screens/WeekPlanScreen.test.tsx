/**
 * The usual week (Spent, stage 2): a week with nothing in it offers the blocks most weeks have, picked with
 * a tap and taken back with one; a week with blocks lists them. Real LokiJS database, the app's own English.
 */
import React from 'react';
import {fireEvent, screen, waitFor} from '@testing-library/react-native';
import {WeekPlanScreen} from '../../../../../src/features/calendar/screens/WeekPlanScreen';
import {endBlockRule, getBlockRules} from '../../../../../src/data/services/blockService';
import {EVERY_DAY, WORK_DAYS} from '../../../../../src/domain/weekdays';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {TODAY, at, calendarEnglish, seedWeek} from '../../../../harness/calendarSeed';
import {renderInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

// The first render loads every module the screen draws with, which alone can take seconds on a busy machine.
jest.setTimeout(30_000);

let userId: string;
beforeEach(async () => {
  jest.useFakeTimers({now: at('12:00'), advanceTimers: true});
  setMockUses24HourClock(true);
  setMockTranslations(calendarEnglish());
  jest.mocked(navigate).mockClear();
  ({userId} = await seedAccounts());
});
afterEach(() => {
  resetLocalizeMock();
  setMockTranslations({});
  jest.useRealTimers();
});

const show = async () => {
  await renderInApp(<WeekPlanScreen />);
  await screen.findByTestId('week-plan-page');
};
const lines = async () =>
  (await getBlockRules(userId)).map(({title, days, startMinute, endMinute}) => [title, days, startMinute, endMinute]);

it('an empty week offers what most weeks have; the picked ones are added at once, and Undo takes them back', async () => {
  await show();
  expect(screen.getByText('Work days · 09:00 – 18:00')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('example-sleep'));
  await fireEvent.press(screen.getByRole('button', {name: 'Add these 3'}));
  expect(await screen.findByText('3 added to your week')).toBeTruthy();
  expect(await screen.findByText('What the week is made of')).toBeTruthy();
  // The two ways are one kind of block: the report counts them together.
  expect((await lines()).sort((a, b) => Number(a[2]) - Number(b[2]))).toEqual([
    ['Commute', WORK_DAYS, 480, 540],
    ['Work', WORK_DAYS, 540, 1080],
    ['Commute', WORK_DAYS, 1080, 1140],
  ]);
  await fireEvent.press(screen.getByRole('button', {name: 'Undo'}));
  expect(await screen.findByText('Pick what fits your week. The times and days can be changed after.')).toBeTruthy();
  expect(await lines()).toEqual([]);
});

it('with none picked there is nothing to add, and an own one can be made instead', async () => {
  await show();
  for (const key of ['sleep', 'there', 'work', 'back']) {
    await fireEvent.press(screen.getByTestId(`example-${key}`));
  }
  expect(screen.getByRole('button', {name: 'Add these 0'})).toBeDisabled();
  await fireEvent.press(screen.getByTestId('example-sleep'));
  expect(screen.getByRole('button', {name: 'Add these 1'})).not.toBeDisabled();
  await fireEvent.press(screen.getByRole('button', {name: 'Add my own'}));
  expect(navigate).toHaveBeenLastCalledWith('BlockRuleScreen', {});
});

it('a week with blocks lists each with its days, times and length, and opens the one tapped', async () => {
  const rules = await seedWeek(userId);
  await show();
  expect(screen.getByText('Every day · 23:00 – 07:00')).toBeTruthy();
  expect(screen.getByText('8 h')).toBeTruthy();
  await fireEvent.press(screen.getByTestId(`rule-${rules.work}`));
  expect(navigate).toHaveBeenLastCalledWith('BlockRuleScreen', {ruleId: rules.work});
  await fireEvent.press(screen.getByTestId('add-rule'));
  expect(navigate).toHaveBeenLastCalledWith('BlockRuleScreen', {});
  // One that ended before today is history, not the usual week.
  await endBlockRule(rules.lunch, TODAY);
  await waitFor(() => expect(screen.queryByTestId(`rule-${rules.lunch}`)).toBeNull());
  expect((await getBlockRules(userId)).find(rule => rule.id === rules.sleep)?.days).toBe(EVERY_DAY);
});
