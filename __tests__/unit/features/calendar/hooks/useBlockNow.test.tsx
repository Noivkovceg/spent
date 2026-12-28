/** Which block goes on and which is offered next, as the clock moves; a tap that failed is said. */
import {act, waitFor} from '@testing-library/react-native';
import {useBlockNow} from '../../../../../src/features/calendar/hooks/useBlockNow';
import * as blocks from '../../../../../src/data/services/blockService';
import {HOUR_MS, MINUTE_MS} from '../../../../../src/domain/time';
import type {IsoDay} from '../../../../../src/domain/types';
import {dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {TODAY, at, calendarEnglish, seedCalendar} from '../../../../harness/calendarSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));
jest.mock('../../../../../src/ui/context/DialogContext', () =>
  require('../../../../harness/mocks/dialogs').dialogContextMock(),
);

beforeEach(() => {
  jest.useFakeTimers({now: at('06:30'), advanceTimers: true});
  setMockUses24HourClock(true);
  setMockTranslations(calendarEnglish());
});
afterEach(() => {
  jest.restoreAllMocks();
  resetLocalizeMock();
  setMockTranslations({});
  jest.useRealTimers();
});
beforeEach(resetDialogs);

const open = async (day: IsoDay = TODAY) => (await renderHookInApp(() => useBlockNow(day))).result;

it('follows the day: the night from yesterday, a gap, the next one two hours ahead', async () => {
  await seedCalendar();
  const result = await open();
  const names = () => [result.current.now?.title ?? null, result.current.next?.title ?? null];
  await waitFor(() => expect(names()).toEqual(['Sleep', 'Commute']));
  await act(async () => jest.advanceTimersByTime(45 * MINUTE_MS)); // 07:15
  expect(names()).toEqual([null, 'Commute']);
  await act(async () => jest.advanceTimersByTime(HOUR_MS)); // 08:15
  expect(names()).toEqual(['Commute', 'Work']);
  expect(result.current.unplanned).toBe(false);
});

it('has nothing on a day that is not today', async () => {
  await seedCalendar();
  const result = await open('2026-11-05');
  await act(async () => jest.advanceTimersByTime(100));
  expect(result.current).toMatchObject({now: null, next: null, unplanned: false});
});

it('says when the end could not be saved', async () => {
  const {userId} = await seedCalendar();
  const result = await open();
  await waitFor(() => expect(result.current.now).not.toBeNull());
  jest.spyOn(blocks, 'correctBlock').mockRejectedValueOnce(new Error('disk full'));
  await act(async () => {
    await (result.current.now ? result.current.endNow(result.current.now) : undefined);
  });
  expect(dialogsSaid()).toEqual([expect.stringContaining("This couldn't be saved.")]);
  expect(await blocks.getBlocks(userId, TODAY, TODAY)).toEqual([]);
});
