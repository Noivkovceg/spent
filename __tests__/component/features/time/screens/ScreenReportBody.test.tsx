/**
 * The Phone page of Stats (Spent): how to allow it, and what it says of a week once it is. The figures are
 * domain/screenTime's. Real LokiJS database, the app's own English, noon on Friday 6 Nov 2026.
 */
import React from 'react';
import {AppState} from 'react-native';
import {act, fireEvent, screen, within} from '@testing-library/react-native';
import {fireGestureHandler, getByGestureTestId} from 'react-native-gesture-handler/jest-utils';
import '../../../../../src/i18n';
import * as phone from '../../../../../src/data/screenTime';
import {setAppKind} from '../../../../../src/data/services/appKindService';
import {saveScreenDays} from '../../../../../src/data/services/screenTimeService';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import {MINUTE_MS} from '../../../../../src/domain/time';
import type {IsoDay} from '../../../../../src/domain/types';
import {ScreenReportBody} from '../../../../../src/features/time/screens/ScreenReportBody';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {weekStartPreference} from '../../../../../src/platform/weekStart';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';

jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

jest.setTimeout(30_000);

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const day = (date: IsoDay, chat: number, video: number) => ({
  day: date,
  ms: (chat + video) * MINUTE_MS,
  unlocks: 30,
  spans: [{start: at(date, '09:00'), end: at(date, '09:00') + (chat + video) * MINUTE_MS}],
  apps: [
    {
      app: 'com.example.chat',
      name: 'Chat',
      ms: chat * MINUTE_MS,
      opens: 12,
      spans: [{start: at(date, '09:00'), end: at(date, '09:00') + chat * MINUTE_MS}],
    },
    {
      app: 'com.example.video',
      name: 'Video',
      ms: video * MINUTE_MS,
      opens: 1,
      spans: [{start: at(date, '09:00') + chat * MINUTE_MS, end: at(date, '09:00') + (chat + video) * MINUTE_MS}],
    },
  ],
});

let userId: string;
let allowed: jest.SpyInstance;
let weekStart: ReturnType<typeof weekStartPreference.get>;
beforeEach(async () => {
  jest.useFakeTimers({now: at('2026-11-06', '12:00'), advanceTimers: true});
  weekStart = weekStartPreference.get();
  weekStartPreference.set('monday');
  allowed = jest.spyOn(phone, 'screenTimeAllowed').mockResolvedValue(true);
  jest.spyOn(phone, 'readPhoneUse').mockResolvedValue({first: 0, stretches: [], unlocks: []});
  jest.spyOn(phone, 'openScreenTimeAccess').mockResolvedValue(undefined);
  userId = (await seedAccounts()).userId;
});
afterEach(() => {
  jest.restoreAllMocks();
  weekStartPreference.set(weekStart);
  jest.useRealTimers();
});

const settle = () => act(() => jest.advanceTimersByTimeAsync(400));
const show = async () => {
  await renderInApp(<ScreenReportBody renderHeader={() => null} />);
  await settle();
};
const twoDays = () => saveScreenDays(userId, [day('2026-11-03', 50, 40), day('2026-11-04', 60, 30)]);

it('says what it would read and opens the phone’s page; back from there it goes away by itself', async () => {
  allowed.mockResolvedValue(false);
  const listeners: Array<(state: 'active') => void> = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    listeners.push(listener as (state: 'active') => void);
    return {remove: () => undefined} as ReturnType<typeof AppState.addEventListener>;
  });
  await show();
  expect(screen.getByText('See where your screen time goes')).toBeOnTheScreen();
  expect(screen.queryByTestId('screen-report-total')).toBeNull();
  await fireEvent.press(screen.getByRole('button', {name: 'Open phone settings'}));
  expect(phone.openScreenTimeAccess).toHaveBeenCalledTimes(1);
  allowed.mockResolvedValue(true);
  await act(async () => listeners.forEach(tell => tell('active')));
  await settle();
  expect(screen.queryByTestId('screen-access')).toBeNull();
  expect(screen.getByText('Nothing is known about these days')).toBeOnTheScreen();
});

it('tells an average day, the apps, and the phone in hand while something was timed', async () => {
  await twoDays();
  await createTimeEntry(userId, {title: 'Study', startAt: at('2026-11-03', '09:00'), endAt: at('2026-11-03', '11:00')});
  await show();
  const hero = within(screen.getByTestId('screen-report-total'));
  expect(hero.getByText('1 h 30 min')).toBeOnTheScreen();
  expect(hero.getByText('Unlocked 30 times a day')).toBeOnTheScreen();
  expect(screen.getByLabelText('Chat, 1 h 50 min, Opened 24 times, 55 min a day')).toBeOnTheScreen();
  expect(screen.getByLabelText('Video, 1 h 10 min, Opened 2 times, 35 min a day')).toBeOnTheScreen();
  expect(screen.getByLabelText(/^Study, 1 h 30 min/)).toBeOnTheScreen();
  // Monday was over before Spent could ask, and is not said to have had none.
  expect(screen.getByRole('button', {name: /^Monday.*: not known$/})).toBeOnTheScreen();
  expect(screen.getByText(/^The phone remembers about a week/)).toBeOnTheScreen();
});

it('a day picked shows its own apps; another period lets go of it', async () => {
  await twoDays();
  await show();
  await fireEvent.press(screen.getByRole('button', {name: /^Tuesday.*: 1 h 30 min$/}));
  expect(screen.getByLabelText('Chat, 50 min, Opened 12 times')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', {name: 'Earlier'}));
  await settle();
  await fireEvent.press(screen.getByRole('button', {name: 'Later'}));
  await settle();
  expect(screen.getByLabelText('Chat, 1 h 50 min, Opened 24 times, 55 min a day')).toBeOnTheScreen();
});

it('opens a goal for the phone, filled in with the average day', async () => {
  await twoDays();
  await show();
  await fireEvent.press(screen.getByRole('button', {name: 'Set a goal'}));
  expect(navigate).toHaveBeenLastCalledWith('MonthGoalScreen', {month: '2026-11', kind: 'screen', baseline: 90});
});

it('keeps what it knows when it may no longer read, and says so', async () => {
  await twoDays();
  allowed.mockResolvedValue(false);
  await show();
  expect(screen.getByText('Spent can no longer read your screen time')).toBeOnTheScreen();
  expect(screen.getByTestId('screen-report-total')).toBeOnTheScreen();
});

it('names the first few things the phone was in hand during, and the rest on a tap', async () => {
  await twoDays();
  const names = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];
  for (const [i, title] of names.entries()) {
    const startAt = at('2026-11-03', '09:00') + i * 5 * MINUTE_MS;
    await createTimeEntry(userId, {title, startAt, endAt: startAt + 5 * MINUTE_MS});
  }
  await show();
  const named = () => names.filter(name => screen.queryByLabelText(new RegExp(`^${name}, 5 min`)) !== null).length;
  const few = named();
  expect(few).toBeLessThan(names.length);
  await fireEvent.press(screen.getAllByRole('button', {name: /^Show all/}).at(-1)!);
  expect(named()).toBe(names.length);
  await fireEvent.press(screen.getAllByRole('button', {name: 'Show fewer'}).at(-1)!);
  expect(named()).toBe(few);
});

it('a swipe goes to the week before, and one button back to this one', async () => {
  await twoDays();
  await show();
  expect(screen.queryByTestId('go-now')).toBeNull();
  await act(async () => fireGestureHandler(getByGestureTestId('turn-pages'), [{translationX: 0}, {translationX: 600}]));
  await settle();
  expect(screen.queryByLabelText(/^Chat, /)).toBeNull();
  await fireEvent.press(screen.getByTestId('go-now'));
  await settle();
  expect(screen.getByLabelText('Chat, 1 h 50 min, Opened 24 times, 55 min a day')).toBeOnTheScreen();
});

it('gathers the apps by what they are for; a kind shows only its own, and lets go again', async () => {
  await twoDays();
  await setAppKind(userId, 'com.example.chat', 'chat');
  await show();
  expect(screen.getByText('What kind of apps')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', {name: 'Chats and calls, 1 h 50 min, Chat'}));
  expect(screen.getByRole('button', {name: 'Chats and calls, 1 h 50 min, Chat', selected: true})).toBeOnTheScreen();
  expect(screen.queryByLabelText(/^Video, /)).toBeNull();
  expect(screen.getByLabelText(/^Chat, /)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', {name: 'Show every kind'}));
  expect(screen.getByLabelText(/^Video, /)).toBeOnTheScreen();
});

it('says nothing of kinds while none of the apps has one', async () => {
  await twoDays();
  await show();
  expect(screen.queryByText('What kind of apps')).toBeNull();
});
