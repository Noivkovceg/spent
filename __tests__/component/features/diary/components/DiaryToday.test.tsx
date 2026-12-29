/** The diary on Today (Spent): the day's entries, a place to write, and the way to the rest. */
import '../../../../../src/i18n';
import React from 'react';
import {fireEvent, screen} from '@testing-library/react-native';
import {createDiaryEntry} from '../../../../../src/data/services/diaryService';
import {DiaryToday} from '../../../../../src/features/diary/components/DiaryToday';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';

jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));
jest.setTimeout(30_000);

it('lists what was written on the day and leads to it, to a new one and to all of them', async () => {
  const {userId} = await seedAccounts();
  const id = await createDiaryEntry(userId, {day: '2026-11-05', minute: 540, body: 'Rain\nall day'});
  await createDiaryEntry(userId, {day: '2026-11-04', body: 'Sun'});
  await renderInApp(<DiaryToday day="2026-11-05" />);
  expect(await screen.findByText('Rain')).toBeTruthy();
  expect(screen.getByText('9:00 AM')).toBeTruthy();
  expect(screen.queryByText('Sun')).toBeNull();
  await fireEvent.press(screen.getByTestId(`diary-${id}`));
  expect(navigate).toHaveBeenLastCalledWith('DiaryEntryScreen', {entryId: id});
  await fireEvent.press(screen.getByTestId('write-diary'));
  expect(navigate).toHaveBeenLastCalledWith('DiaryEntryScreen', {day: '2026-11-05'});
  await fireEvent.press(screen.getByTestId('open-diary'));
  expect(navigate).toHaveBeenLastCalledWith('DiaryScreen');
});
