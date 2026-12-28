/**
 * What an expense was paid during (Spent, stage 1): the day's stretches of time, the last first, or
 * nothing. One tap picks and closes; the one it has is the checked row.
 */
import React from 'react';
import {fireEvent, screen} from '@testing-library/react-native';
import {SheetManager} from 'react-native-actions-sheet';
import en from '../../../../src/i18n/locales/en.json';
import {DuringPickerSheet} from '../../../../src/ui/sheets/DuringPickerSheet';
import type {TimeEntryData} from '../../../../src/domain/time';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../harness/mocks/localize';
import {setMockTranslations} from '../../../harness/mocks/reactI18next';
import {renderInApp} from '../../../harness/render';

jest.mock('react-i18next', () => require('../../../harness/mocks/reactI18next'));
jest.mock('../../../../src/ui/molecules/CustomBottomSheet', () => require('../../../harness/mocks/bottomSheet'));

let hide: jest.SpyInstance;
beforeEach(() => {
  setMockUses24HourClock(true);
  setMockTranslations(Object.fromEntries(Object.entries(en.time).map(([key, text]) => [`time.${key}`, text])));
  hide = jest.spyOn(SheetManager, 'hide').mockResolvedValue(undefined);
});
afterEach(() => {
  jest.restoreAllMocks();
  resetLocalizeMock();
  setMockTranslations({});
});

const at = (clock: string): number => new Date(`2026-11-06T${clock}:00`).getTime();
const entry = (id: string, title: string, from: string, to: string | null): TimeEntryData => ({
  id,
  userId: 'u1',
  taskId: null,
  title,
  categoryId: null,
  startAt: at(from),
  endAt: to === null ? null : at(to),
});
const DAY = [
  entry('walk', 'Walk', '09:00', '09:40'),
  entry('none', '', '10:00', '10:30'),
  entry('now', 'Lunch', '12:00', null),
];

const show = async (selectedId: string | null) => {
  const onSelect = jest.fn();
  await renderInApp(<DuringPickerSheet sheetId="during-picker-sheet" payload={{entries: DAY, selectedId, onSelect}} />);
  return onSelect;
};

it('lists nothing first, then the day from its last stretch back; a tap picks one and closes', async () => {
  const onSelect = await show('now');
  expect(screen.getAllByRole('radio').map(row => row.props['accessibilityLabel'])).toEqual([
    'Nothing timed',
    'Lunch, 12:00 – now',
    'No name yet, 10:00 – 10:30',
    'Walk, 09:00 – 09:40',
  ]);
  expect(screen.getByRole('radio', {checked: true}).props['accessibilityLabel']).toBe('Lunch, 12:00 – now');
  await fireEvent.press(screen.getByRole('radio', {name: 'Walk, 09:00 – 09:40'}));
  expect(onSelect.mock.calls).toEqual([['walk']]);
  expect(hide).toHaveBeenCalledWith('during-picker-sheet');
});

it('Nothing timed takes it off; closing the sheet changes nothing', async () => {
  const onSelect = await show('walk');
  await fireEvent.press(screen.getByRole('button', {name: 'close-sheet'}));
  expect(onSelect).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('radio', {name: 'Nothing timed'}));
  expect(onSelect.mock.calls).toEqual([[null]]);
});
