/**
 * A stretch of time on its own page (Spent, stage 1): "What was it?" after an unnamed timer, both times
 * open to correction, and nothing impossible saved. The form's finer rules are in useTimeEntryForm's
 * own tests. Real LokiJS database, the app's own English, noon on 6 Nov 2026.
 */
import React from 'react';
import {act, fireEvent, screen, waitFor} from '@testing-library/react-native';
import {DateTimePickerAndroid} from '@react-native-community/datetimepicker';
import en from '../../../../../src/i18n/locales/en.json';
import {TimeEntryScreen} from '../../../../../src/features/time/screens/TimeEntryScreen';
import {
  createTimeEntry,
  getEntriesIn,
  getTimeEntryById,
  startTimer,
  stopTimer,
} from '../../../../../src/data/services/timeService';
import {goBack, navigate} from '../../../../../src/platform/navigationUtils';
import {dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import * as services from '../../../../harness/services';
import {renderInApp} from '../../../../harness/render';

let mockParams: {entryId?: string; finish?: boolean; day?: string; startAt?: number; endAt?: number} | undefined;
jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('../../../../../src/ui/context/DialogContext', () =>
  require('../../../../harness/mocks/dialogs').dialogContextMock(),
);
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
  useRoute: () => ({params: mockParams}),
}));

// The first render loads every module the screen draws with, which alone can take seconds on a busy machine.
jest.setTimeout(30_000);

const english = (namespace: 'time' | 'common') =>
  Object.fromEntries(Object.entries(en[namespace]).map(([key, text]) => [`${namespace}.${key}`, String(text)]));

const TODAY = '2026-11-06';
const YESTERDAY = '2026-11-05';
const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();

let seed: AccountsSeed;
/** What the phone's own time or date dialog gives back; null is Cancel. */
let picked: Date | null;
beforeEach(async () => {
  jest.useFakeTimers({now: at(TODAY, '12:00'), advanceTimers: true});
  setMockUses24HourClock(true);
  setMockTranslations({...english('time'), ...english('common')});
  resetDialogs();
  jest.mocked(goBack).mockClear();
  jest.mocked(navigate).mockClear();
  jest.spyOn(DateTimePickerAndroid, 'open').mockImplementation(({onChange}) => {
    const event = {type: picked ? 'set' : 'dismissed', nativeEvent: {timestamp: 0, utcOffset: 0}} as const;
    onChange?.(event, picked ?? undefined);
  });
  seed = await seedAccounts();
});
afterEach(() => {
  jest.restoreAllMocks();
  resetLocalizeMock();
  setMockTranslations({});
  jest.useRealTimers();
});

const show = async (params: typeof mockParams, title: string) => {
  mockParams = params;
  await renderInApp(<TimeEntryScreen />);
  await screen.findByRole('header', {name: title});
};
const pick = async (field: string, answer: Date | null) => {
  picked = answer;
  await fireEvent.press(screen.getByRole('button', {name: field}));
};
const save = () => screen.getByRole('button', {name: 'Save'});
const all = () => getEntriesIn(seed.userId, {start: at('2026-10-01', '00:00'), end: at('2026-12-01', '00:00')});

it('after an unnamed timer it asks what it was, with a category and both its times', async () => {
  const id = await createTimeEntry(seed.userId, {startAt: at(TODAY, '10:00'), endAt: at(TODAY, '11:20')});
  await show({entryId: id, finish: true}, 'What was it?');
  expect(screen.getByRole('button', {name: 'Started, 10:00'})).toBeTruthy();
  expect(screen.getByRole('button', {name: 'Ended, 11:20'})).toBeTruthy();
  expect(screen.getByText('1 h 20 min')).toBeTruthy();
  await fireEvent.changeText(screen.getByPlaceholderText('Cooking, report, walk…'), 'Cooking');
  await fireEvent.press(await screen.findByLabelText('Snacks'));
  await fireEvent.press(save());
  await waitFor(() => expect(goBack).toHaveBeenCalled());
  expect(await getTimeEntryById(id)).toMatchObject({title: 'Cooking', categoryId: seed.snacks});
});

it('both times can be corrected, and only the half that was picked changes', async () => {
  const id = await createTimeEntry(seed.userId, {
    title: 'Walk',
    startAt: at(TODAY, '10:00'),
    endAt: at(TODAY, '11:00'),
  });
  await show({entryId: id}, 'Change time');
  await pick('Started, 10:00', new Date(at('2020-01-01', '09:15')));
  await pick('Ended, 11:00', new Date(at('2020-01-01', '09:45')));
  expect(screen.getByText('30 min')).toBeTruthy();
  await pick('Started, 09:15', null); // Cancel keeps it
  await pick('Started, Fri, Nov 6', new Date(at(YESTERDAY, '00:00')));
  await pick('Ended, Fri, Nov 6', new Date(at(YESTERDAY, '00:00')));
  await fireEvent.press(save());
  await waitFor(() => expect(goBack).toHaveBeenCalled());
  expect(await getTimeEntryById(id)).toMatchObject({startAt: at(YESTERDAY, '09:15'), endAt: at(YESTERDAY, '09:45')});
});

it('an impossible time says what is wrong and blocks Save until it is put right', async () => {
  await show({}, 'Add time');
  await fireEvent.changeText(screen.getByPlaceholderText('Cooking, report, walk…'), 'Walk');
  await pick('Ended, 12:00', new Date(at(TODAY, '10:30')));
  expect(screen.getByText('This is before it started.')).toBeTruthy();
  expect(save()).toBeDisabled();
  await pick('Ended, 10:30', new Date(at(TODAY, '18:00')));
  expect(screen.getByText('This time has not come yet.')).toBeTruthy();
  await fireEvent.press(save());
  expect(await all()).toEqual([]);

  await pick('Ended, 18:00', new Date(at(TODAY, '11:40')));
  expect(screen.queryByText('This time has not come yet.')).toBeNull();
  await fireEvent.press(save());
  await waitFor(() => expect(goBack).toHaveBeenCalled());
  expect(await all()).toEqual([
    expect.objectContaining({title: 'Walk', startAt: at(TODAY, '11:00'), endAt: at(TODAY, '11:40')}),
  ]);
});

it('a day gone by opens on that day', async () => {
  await show({day: YESTERDAY}, 'Add time');
  expect(screen.getByRole('button', {name: 'Started, Thu, Nov 5'})).toBeTruthy();
  expect(screen.getByRole('button', {name: 'Ended, 13:00'})).toBeTruthy();
});

it('a gap is opened with both its times, and saved as it was', async () => {
  const gap = {startAt: at(TODAY, '09:10'), endAt: at(TODAY, '10:40')};
  await show({day: TODAY, ...gap}, 'Add time');
  await fireEvent.press(screen.getByRole('button', {name: 'Save'}));
  await waitFor(() => expect(goBack).toHaveBeenCalled());
  const saved = await getEntriesIn(seed.userId, {start: gap.startAt, end: gap.endAt});
  expect(saved).toMatchObject([gap]);
});

it('one still running says so, counts on, and can be stopped here', async () => {
  const id = await startTimer(seed.userId, {title: 'Walk'}, {startAt: at(TODAY, '11:30')});
  await show({entryId: id}, 'Change time');
  expect(screen.getByText('Still running')).toBeTruthy();
  expect(screen.getByText('30 min')).toBeTruthy();
  await act(async () => jest.advanceTimersByTime(10 * 60_000));
  expect(screen.getByText('40 min')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', {name: 'Stop now'}));
  expect(screen.getByRole('button', {name: 'Ended, 12:10'})).toBeTruthy();
  await fireEvent.press(save());
  await waitFor(async () => expect((await getTimeEntryById(id))?.endAt).not.toBeNull());
});

it('lists what was spent during it, and deleting it keeps that spending', async () => {
  const id = await createTimeEntry(seed.userId, {
    title: 'Lunch',
    startAt: at(TODAY, '11:00'),
    endAt: at(TODAY, '11:30'),
  });
  const soup = await services.createExpense(seed.userId, 'Soup', 250, '', seed.snacks, `${TODAY}T11:10:00`);
  await show({entryId: id}, 'Change time');
  await fireEvent.press(await screen.findByRole('button', {name: 'Soup, ₹250'}));
  expect(navigate).toHaveBeenCalledWith('UpdateTransactionScreen', {expenseId: soup});
  await fireEvent.press(screen.getByRole('button', {name: 'Delete this time'}));
  await waitFor(() => expect(goBack).toHaveBeenCalled());
  expect(dialogsSaid()).toEqual([]);
  expect(await screen.findByText('Deleted: Lunch, 30 min')).toBeTruthy();
  await act(() => jest.advanceTimersByTimeAsync(20_000));
  expect(await all()).toEqual([]);
  expect(await services.getExpenseById(soup)).toMatchObject({title: 'Soup'});
});

it('one stopped too early is gone on with from here', async () => {
  const id = await startTimer(seed.userId, {title: 'Walk'}, {startAt: at(TODAY, '11:00')});
  await stopTimer(seed.userId, at(TODAY, '11:59'));
  await show({entryId: id}, 'Change time');
  await fireEvent.press(screen.getByRole('button', {name: 'Continue'}));
  await waitFor(() => expect(goBack).toHaveBeenCalled());
  expect(await getTimeEntryById(id)).toMatchObject({startAt: at(TODAY, '11:00'), endAt: null});
});

it('one of last week is not offered to go on with', async () => {
  const id = await createTimeEntry(seed.userId, {
    title: 'Walk',
    startAt: at('2026-11-02', '10:00'),
    endAt: at('2026-11-02', '11:00'),
  });
  await show({entryId: id}, 'Change time');
  expect(screen.queryByRole('button', {name: 'Continue'})).toBeNull();
});

it('one deleted elsewhere is said to be gone', async () => {
  mockParams = {entryId: 'gone'};
  await renderInApp(<TimeEntryScreen />);
  expect(await screen.findByText(en.common.recordMissing)).toBeTruthy();
});
