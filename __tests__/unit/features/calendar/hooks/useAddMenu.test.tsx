/** What a day or a moment of it can be given: only the past was done, only what is ahead is planned. */
import {SheetManager} from 'react-native-actions-sheet';
import {useAddMenu, type TappedSide} from '../../../../../src/features/calendar/hooks/useAddMenu';
import type {IsoDay} from '../../../../../src/domain/types';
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
  ['a day gone by', '2026-11-05', null, ['did', 'block']],
  ['today', TODAY, null, ['did', 'plan', 'block']],
  ['a day to come', '2026-11-07', null, ['plan', 'block']],
  ['this morning', TODAY, {clock: '09:00', side: null}, ['did', 'block']],
  ['a quarter of an hour ago', TODAY, {clock: '14:15', side: null}, ['did', 'plan', 'block']],
  ['tonight', TODAY, {clock: '20:00', side: null}, ['plan', 'block']],
  ['this morning, in the plan', TODAY, {clock: '09:00', side: 'plan'}, ['plan', 'block']],
  ['this morning, in what happened', TODAY, {clock: '09:00', side: 'real'}, ['did', 'block']],
] as const)('%s', async (_name, day, tapped, names) => {
  expect(await offered(day, tapped)).toEqual(names);
});
