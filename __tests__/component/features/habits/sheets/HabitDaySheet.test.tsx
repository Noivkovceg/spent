/** One day of a habit, said in full: how it went or how much, skipped, and a note. The app's own English. */
import '../../../../../src/i18n';
import React from 'react';
import {fireEvent, screen} from '@testing-library/react-native';
import {SheetManager} from 'react-native-actions-sheet';
import {HabitDaySheet} from '../../../../../src/features/habits/sheets/HabitDaySheet';
import type {HabitData, HabitEntryData} from '../../../../../src/domain/habits';
import {renderWithTheme} from '../../../../harness/render';

jest.mock('../../../../../src/ui/molecules/CustomBottomSheet', () => require('../../../../harness/mocks/bottomSheet'));

const HABIT: HabitData = {
  id: 'h',
  userId: 'u1',
  title: 'Read',
  question: '',
  note: '',
  kind: 'yesNo',
  unit: '',
  target: 1,
  targetKind: 'atLeast',
  times: 1,
  perDays: 1,
  categoryId: null,
  icon: null,
  color: '#4588BB',
  reminderMinute: null,
  reminderDays: 127,
  timerBy: 'none',
  timerTitle: '',
  timerMinutes: 10,
  takesMinutes: 0,
  archivedAt: null,
  sortOrder: 0,
};
const PAGES: HabitData = {...HABIT, title: 'Pages', kind: 'number', unit: 'pages', target: 20};
const said = (over: Partial<HabitEntryData>): HabitEntryData => ({
  id: 'e',
  habitId: 'h',
  day: '2026-11-06',
  state: 'done',
  value: 1,
  note: '',
  source: 'hand',
  ...over,
});

let hide: jest.SpyInstance;
const onSay = jest.fn();
beforeEach(() => {
  hide = jest.spyOn(SheetManager, 'hide').mockResolvedValue(undefined);
  onSay.mockClear();
});
afterEach(() => jest.restoreAllMocks());
const show = (habit: HabitData, entry?: HabitEntryData) =>
  renderWithTheme(<HabitDaySheet sheetId="habit-day-sheet" payload={{habit, day: '2026-11-06', entry, onSay}} />);
const choose = (name: string) => fireEvent.press(screen.getByRole('radio', {name}));
const save = () => fireEvent.press(screen.getByRole('button', {name: 'Save'}));

it('a yes or no: done, missed or skipped, with a note', async () => {
  await show(HABIT);
  expect(screen.getByText('Friday, November 6')).toBeTruthy();
  expect(screen.getByRole('radio', {name: 'Nothing said'})).toBeChecked();
  await choose('Skipped');
  expect(screen.getByText(/counts neither for nor against you/)).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Note'), ' On the road ');
  await save();
  expect(onSay.mock.calls).toEqual([[{state: 'skipped', value: 0, note: 'On the road'}]]);
  expect(hide).toHaveBeenCalledWith('habit-day-sheet');
});

it('done is worth one; a note on a day with nothing said makes it a missed one', async () => {
  await show(HABIT);
  await choose('Done');
  await save();
  await choose('Nothing said');
  await fireEvent.changeText(screen.getByLabelText('Note'), 'Ill');
  await save();
  expect(onSay.mock.calls).toEqual([[{state: 'done', value: 1, note: ''}], [{state: 'missed', value: 0, note: 'Ill'}]]);
});

it('takes a day back to nothing said', async () => {
  await show(HABIT, said({}));
  expect(screen.getByRole('radio', {name: 'Done'})).toBeChecked();
  await choose('Nothing said');
  await save();
  expect(onSay.mock.calls).toEqual([[null]]);
});

it('a number is asked for beside its target, with a comma or a dot, and nothing else is taken for one', async () => {
  await show(PAGES);
  expect(screen.getByText('At least 20 pages a day')).toBeTruthy();
  expect(screen.getByRole('button', {name: 'Save'})).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText('pages'), 'a few');
  expect(screen.getByText('Write a number')).toBeTruthy();
  await fireEvent(screen.getByLabelText('pages'), 'submitEditing');
  expect(onSay).not.toHaveBeenCalled();
  await fireEvent.changeText(screen.getByLabelText('pages'), '12,5');
  await fireEvent(screen.getByLabelText('pages'), 'submitEditing');
  expect(onSay.mock.calls).toEqual([[{state: 'done', value: 12.5, note: ''}]]);
});

it('opens with what was said before', async () => {
  await show(PAGES, said({value: 12, note: 'In bed'}));
  expect(screen.getByLabelText('pages')).toHaveProp('value', '12');
  expect(screen.getByLabelText('Note')).toHaveProp('value', 'In bed');
});

it('draws nothing without a day to speak of', async () => {
  await renderWithTheme(<HabitDaySheet sheetId="habit-day-sheet" />);
  expect(screen.queryByText('Save')).toBeNull();
});
