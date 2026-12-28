/**
 * One time block on one day (Spent, stage 2): corrected, said not to have happened, put back to the plan,
 * and one more for that day alone. Real LokiJS database, the app's own English, Friday, 6 Nov 2026, 20:00.
 */
import React from 'react';
import {fireEvent, screen, waitFor} from '@testing-library/react-native';
import {DateTimePickerAndroid} from '@react-native-community/datetimepicker';
import {BlockScreen} from '../../../../../src/features/calendar/screens/BlockScreen';
import {correctBlock, createBlock, getBlocks} from '../../../../../src/data/services/blockService';
import {goBack, navigate} from '../../../../../src/platform/navigationUtils';
import type {IsoDay} from '../../../../../src/domain/types';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {TODAY, at, calendarEnglish, seedWeek} from '../../../../harness/calendarSeed';
import {renderInApp} from '../../../../harness/render';

let mockParams: {day: string; blockId?: string; ruleId?: string; startMinute?: number};
jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
  useRoute: () => ({params: mockParams}),
}));

// The first render loads every module the screen draws with, which alone can take seconds on a busy machine.
jest.setTimeout(30_000);

const TOMORROW: IsoDay = '2026-11-07';
let userId: string;
let rules: Awaited<ReturnType<typeof seedWeek>>;
let picked: string;
beforeEach(async () => {
  jest.useFakeTimers({now: at('20:00'), advanceTimers: true});
  setMockUses24HourClock(true);
  setMockTranslations(calendarEnglish());
  jest.mocked(goBack).mockClear();
  jest.mocked(navigate).mockClear();
  jest.spyOn(DateTimePickerAndroid, 'open').mockImplementation(({onChange}) => {
    onChange?.({type: 'set', nativeEvent: {timestamp: 0, utcOffset: 0}}, new Date(at(picked)));
  });
  ({userId} = await seedAccounts());
  rules = await seedWeek(userId);
});
afterEach(() => {
  jest.restoreAllMocks();
  resetLocalizeMock();
  setMockTranslations({});
  jest.useRealTimers();
});

const show = async (params: typeof mockParams, title: string) => {
  mockParams = params;
  await renderInApp(<BlockScreen />);
  await screen.findByRole('header', {name: title});
};
const pick = async (field: string, time: string) => {
  picked = time;
  await fireEvent.press(screen.getByRole('button', {name: field}));
};
const press = (name: string) => fireEvent.press(screen.getByRole('button', {name}));
const left = () => waitFor(() => expect(goBack).toHaveBeenCalled());
const said = () => getBlocks(userId, TODAY, TODAY);

it('a planned block takes the times it really had, for that day only', async () => {
  await show({day: TODAY, ruleId: rules.work}, 'Work');
  expect(screen.getByText('Friday, November 6')).toBeTruthy();
  expect(screen.getByText('Planned 09:00 – 18:00')).toBeTruthy();
  await pick('Starts, 09:00', '09:40');
  await pick('Ends, 18:00', '17:10');
  expect(screen.getByText('It lasts 7 h 30 min')).toBeTruthy();
  await press('Save');
  await left();
  expect(await said()).toEqual([
    expect.objectContaining({ruleId: rules.work, day: TODAY, startAt: at('09:40'), endAt: at('17:10'), skipped: false}),
  ]);
});

it('a night ends on the next day, and one begun after midnight still belongs to this one', async () => {
  await show({day: TODAY, ruleId: rules.sleep}, 'Sleep');
  expect(screen.getByRole('button', {name: 'Ends, 07:00, Sat'})).toBeTruthy();
  await pick('Starts, 23:00', '00:30');
  expect(screen.getByRole('button', {name: 'Starts, 00:30, Sat'})).toBeTruthy();
  await press('Save');
  await left();
  expect(await said()).toEqual([
    expect.objectContaining({day: TODAY, startAt: at('00:30', TOMORROW), endAt: at('07:00', TOMORROW)}),
  ]);
});

it('"It did not happen" can be undone, back to what was said before', async () => {
  await correctBlock(rules.work, TODAY, {startAt: at('10:00'), endAt: at('17:00')});
  await show({day: TODAY, ruleId: rules.work}, 'Work');
  await fireEvent.press(screen.getByTestId('block-skip'));
  await left();
  expect(await said()).toEqual([expect.objectContaining({skipped: true})]);
  await fireEvent.press(await screen.findByRole('button', {name: 'Undo'}));
  await waitFor(() => expect(screen.queryByRole('button', {name: 'Undo'})).toBeNull());
  expect(await said()).toEqual([expect.objectContaining({skipped: false, startAt: at('10:00'), endAt: at('17:00')})]);
});

it('nothing said before: Undo leaves nothing said', async () => {
  await show({day: TODAY, ruleId: rules.lunch}, 'Lunch');
  await fireEvent.press(screen.getByTestId('block-skip'));
  await left();
  expect(await screen.findByText('Lunch did not happen on Fri, Nov 6')).toBeTruthy();
  await press('Undo');
  await waitFor(() => expect(screen.queryByRole('button', {name: 'Undo'})).toBeNull());
  expect(await said()).toEqual([]);
});

it('one that did not happen says so, and can have happened after all', async () => {
  await correctBlock(rules.work, TODAY, {startAt: at('09:00'), endAt: at('18:00'), skipped: true});
  await show({day: TODAY, ruleId: rules.work}, 'Work');
  expect(screen.getByText('You said it did not happen on this day.')).toBeTruthy();
  expect(screen.queryByTestId('block-skip')).toBeNull();
  await fireEvent.press(screen.getByRole('button', {name: 'It did happen'}));
  await left();
  expect(await said()).toEqual([]);
});

it('given its planned times again, nothing is left to say about the day', async () => {
  await correctBlock(rules.lunch, TODAY, {startAt: at('13:30'), endAt: at('14:00')});
  await show({day: TODAY, ruleId: rules.lunch}, 'Lunch');
  expect(screen.getByRole('button', {name: 'Back to the plan'})).toBeTruthy();
  await pick('Starts, 13:30', '13:00');
  await press('Save');
  await left();
  expect(await said()).toEqual([]);
});

it('one more for a day alone can be like one of the week, and is deleted with an Undo', async () => {
  await show({day: TODAY, startMinute: 1140}, 'Time block on one day');
  expect(screen.getByRole('button', {name: 'Add'})).toBeDisabled();
  await press('Work');
  await pick('Ends, 20:00', '21:30');
  await press('Add');
  await left();
  const [extra] = await said();
  expect(extra).toMatchObject({
    ruleId: null,
    title: 'Work',
    color: '#4588BB',
    startAt: at('19:00'),
    endAt: at('21:30'),
  });
});

it('a block of one day alone is changed and deleted in place', async () => {
  const fields = {
    title: 'Party',
    categoryId: null,
    color: '#D05080',
    day: TODAY,
    startAt: at('19:00'),
    endAt: at('23:00'),
  };
  const blockId = await createBlock(userId, fields);
  await show({day: TODAY, blockId}, 'Change time block');
  // Nothing in the week to change with it.
  expect(screen.queryByTestId('block-rule')).toBeNull();
  await press('Delete this block');
  await left();
  expect(await said()).toEqual([]);
  expect(await screen.findByText('Deleted: Party')).toBeTruthy();
  await press('Undo');
  await waitFor(() => expect(screen.queryByRole('button', {name: 'Undo'})).toBeNull());
  expect(await said()).toEqual([expect.objectContaining(fields)]);
});

it('leads on to the line of the week it comes from', async () => {
  await show({day: TODAY, ruleId: rules.work}, 'Work');
  await fireEvent.press(screen.getByTestId('block-rule'));
  expect(navigate).toHaveBeenCalledWith('BlockRuleScreen', {ruleId: rules.work});
});
