/**
 * The time block going on, on Today (Spent, stage 2): one tap says when it really ended or the next one
 * began, and Undo takes that back; a week with nothing in it gets one line, which can be put away for good.
 * Real LokiJS database, the app's own English, Friday, 6 Nov 2026.
 */
import React from 'react';
import {act, fireEvent, screen, waitFor} from '@testing-library/react-native';
import {BlockNow} from '../../../../../src/features/calendar/components/BlockNow';
import {correctBlock, createBlock, createBlockRule, getBlocks} from '../../../../../src/data/services/blockService';
import type {IsoDay} from '../../../../../src/domain/types';
import {WORK_DAYS} from '../../../../../src/domain/weekdays';
import {gettingStartedHiddenPreference} from '../../../../../src/platform/gettingStarted';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {weekInviteHiddenPreference} from '../../../../../src/platform/weekInvite';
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

// The first render loads every module, which alone can take seconds on a busy machine.
jest.setTimeout(30_000);

const YESTERDAY: IsoDay = '2026-11-05';
let userId: string;
beforeEach(async () => {
  jest.useFakeTimers({now: at('17:10'), advanceTimers: true});
  setMockUses24HourClock(true);
  setMockTranslations(calendarEnglish());
  jest.mocked(navigate).mockClear();
  gettingStartedHiddenPreference.set(true);
  weekInviteHiddenPreference.set(false);
  ({userId} = await seedAccounts());
});
afterEach(() => {
  gettingStartedHiddenPreference.set(false);
  weekInviteHiddenPreference.set(false);
  resetLocalizeMock();
  setMockTranslations({});
  jest.useRealTimers();
});

/** The usual week, with the way home at six. */
const seedWithWayHome = async () => {
  const wayHome = {
    title: 'Commute',
    categoryId: null,
    color: '#A67C20',
    days: WORK_DAYS,
    startMinute: 1080,
    endMinute: 1140,
  };
  return {...(await seedWeek(userId)), home: await createBlockRule(userId, wayHome, '2026-10-01')};
};
const said = () => getBlocks(userId, TODAY, TODAY);
const press = (name: string) => fireEvent.press(screen.getByRole('button', {name}));

it('says which block it is and until when, and opens it to correct', async () => {
  const {work} = await seedWithWayHome();
  await renderInApp(<BlockNow day={TODAY} />);
  await fireEvent.press(await screen.findByRole('button', {name: 'Work until 18:00'}));
  expect(navigate).toHaveBeenCalledWith('BlockScreen', {day: TODAY, blockId: undefined, ruleId: work});
  expect(screen.getByText('Commute at 18:00')).toBeTruthy();
});

it('"It ended now" gives it its real end, and Undo leaves the day as planned', async () => {
  const {work} = await seedWithWayHome();
  await renderInApp(<BlockNow day={TODAY} />);
  await screen.findByText('Work until 18:00');
  await press('It ended now');
  expect(await screen.findByText('Work ended at 17:10')).toBeTruthy();
  await waitFor(() => expect(screen.queryByText('Work until 18:00')).toBeNull());
  // On the way already? The next one is still offered.
  expect(screen.getByText('Commute at 18:00')).toBeTruthy();
  const [corrected] = await said();
  expect(corrected).toMatchObject({ruleId: work, startAt: at('09:00')});
  expect(Math.abs((corrected?.endAt ?? 0) - at('17:10'))).toBeLessThan(5000);
  await press('Undo');
  expect(await screen.findByText('Work until 18:00')).toBeTruthy();
  expect(await said()).toEqual([]);
});

it('"Started now" on the next one cuts the one going on, and Undo gives back an earlier correction', async () => {
  const {home} = await seedWithWayHome();
  const longer = {startAt: at('18:00'), endAt: at('19:30')};
  await correctBlock(home, TODAY, longer);
  await renderInApp(<BlockNow day={TODAY} />);
  await screen.findByText('Commute at 18:00');
  await press('Started now');
  expect(await screen.findByText('Commute until 19:30')).toBeTruthy();
  expect(screen.queryByText('Work until 18:00')).toBeNull();
  await press('Undo');
  expect(await screen.findByText('Work until 18:00')).toBeTruthy();
  expect(await said()).toEqual([expect.objectContaining(longer)]);
});

it('a night that began yesterday is corrected on its own day', async () => {
  jest.setSystemTime(at('06:30'));
  const {sleep} = await seedWeek(userId);
  await renderInApp(<BlockNow day={TODAY} />);
  await screen.findByText('Sleep until 07:00');
  await press('It ended now');
  await screen.findByText('Sleep ended at 06:30');
  expect(await getBlocks(userId, YESTERDAY, YESTERDAY)).toEqual([
    expect.objectContaining({ruleId: sleep, day: YESTERDAY, startAt: at('23:00', YESTERDAY)}),
  ]);
});

it('a block of this day alone ends too', async () => {
  const fields = {
    title: 'Party',
    categoryId: null,
    color: '#D05080',
    day: TODAY,
    startAt: at('16:00'),
    endAt: at('20:00'),
  };
  await createBlock(userId, fields);
  await renderInApp(<BlockNow day={TODAY} />);
  await screen.findByText('Party until 20:00');
  await press('It ended now');
  await screen.findByText('Party ended at 17:10');
  await press('Undo');
  expect(await screen.findByText('Party until 20:00')).toBeTruthy();
  expect(await said()).toEqual([expect.objectContaining(fields)]);
});

it('says nothing on another day, nor when the next block is hours away', async () => {
  await seedWeek(userId);
  const view = await renderInApp(<BlockNow day={YESTERDAY} />);
  await act(async () => jest.advanceTimersByTime(50));
  expect(screen.queryByTestId('block-now')).toBeNull();
  await view.unmount();
  // Between the end of the last block and the night.
  jest.setSystemTime(at('20:30'));
  await renderInApp(<BlockNow day={TODAY} />);
  await act(async () => jest.advanceTimersByTime(50));
  expect(screen.queryByTestId('block-now')).toBeNull();
  expect(screen.queryByTestId('week-invite')).toBeNull();
});

describe('with no usual week yet', () => {
  it('one line offers to set it up, and put away it never comes back', async () => {
    const view = await renderInApp(<BlockNow day={TODAY} />);
    await fireEvent.press(await screen.findByRole('button', {name: 'Add work, sleep and the way there to your day'}));
    expect(navigate).toHaveBeenCalledWith('WeekPlanScreen');
    await press('Do not suggest this again');
    expect(screen.queryByTestId('week-invite')).toBeNull();
    await view.unmount();
    await renderInApp(<BlockNow day={TODAY} />);
    await act(async () => jest.advanceTimersByTime(50));
    expect(screen.queryByTestId('week-invite')).toBeNull();
  });

  it('waits while the first steps, which offer the same, are still shown', async () => {
    gettingStartedHiddenPreference.set(false);
    await renderInApp(<BlockNow day={TODAY} />);
    await act(async () => jest.advanceTimersByTime(50));
    expect(screen.queryByTestId('week-invite')).toBeNull();
  });
});
