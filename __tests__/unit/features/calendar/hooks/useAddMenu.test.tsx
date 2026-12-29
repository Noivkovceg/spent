/** What a day or a moment of it can be given: only the past was done, only what is ahead is planned. */
import {SheetManager} from 'react-native-actions-sheet';
import {useAddMenu, type TappedSide} from '../../../../../src/features/calendar/hooks/useAddMenu';
import type {IsoDay} from '../../../../../src/domain/types';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {TODAY, at, calendarEnglish} from '../../../../harness/calendarSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));

beforeEach(() => {
  jest.useFakeTimers({now: at('14:25'), advanceTimers: true});
  setMockUses24HourClock(true);
  setMockTranslations(calendarEnglish());
});
afterEach(() => {
  jest.restoreAllMocks();
  resetLocalizeMock();
  setMockTranslations({});
  jest.useRealTimers();
});

const offered = async (day: IsoDay, tapped: {clock: string; side: TappedSide} | null) => {
  const sheet = jest.spyOn(SheetManager, 'show').mockResolvedValue(undefined);
  const {result} = await renderHookInApp(() => useAddMenu(day));
  await result.current(tapped && {moment: at(tapped.clock, day), side: tapped.side, picture: null});
  const payload = sheet.mock.lastCall?.[1]?.payload as {extraActions: Array<{name: string}>};
  return payload.extraActions.map(choice => choice.name);
};

it.each([
  ['a day gone by', '2026-11-05', null, ['did', 'block', 'diary']],
  ['today', TODAY, null, ['did', 'plan', 'block', 'diary']],
  ['a day to come', '2026-11-07', null, ['plan', 'block', 'diary']],
  ['this morning', TODAY, {clock: '09:00', side: null}, ['did', 'block', 'diary']],
  ['a quarter of an hour ago', TODAY, {clock: '14:15', side: null}, ['did', 'plan', 'block', 'diary']],
  ['tonight', TODAY, {clock: '20:00', side: null}, ['plan', 'block', 'diary']],
  ['this morning, in the plan', TODAY, {clock: '09:00', side: 'plan'}, ['plan', 'block', 'diary']],
  ['this morning, in what happened', TODAY, {clock: '09:00', side: 'real'}, ['did', 'block', 'diary']],
] as const)('%s', async (_name, day, tapped, names) => {
  expect(await offered(day, tapped)).toEqual(names);
});

it('words are written about the day, at the time that was tapped', async () => {
  const sheet = jest.spyOn(SheetManager, 'show').mockResolvedValue(undefined);
  const {result} = await renderHookInApp(() => useAddMenu('2026-11-05'));
  const write = async (tapped: Parameters<typeof result.current>[0]) => {
    await result.current(tapped);
    const payload = sheet.mock.lastCall?.[1]?.payload as {extraActions: Array<{name: string; onPress: () => void}>};
    payload.extraActions.find(({name}) => name === 'diary')?.onPress();
  };
  await write(null);
  expect(navigate).toHaveBeenLastCalledWith('DiaryEntryScreen', {day: '2026-11-05', minute: undefined});
  await write({moment: at('21:30', '2026-11-05'), side: null, picture: null});
  expect(navigate).toHaveBeenLastCalledWith('DiaryEntryScreen', {day: '2026-11-05', minute: 1290});
});
