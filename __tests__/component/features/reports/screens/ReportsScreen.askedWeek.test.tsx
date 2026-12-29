/**
 * A week another page asks for (Spent: "Last week" on Today) opens on Stats, Time, whatever was open
 * there; a tab picked by hand is the present again. Real LokiJS database and the real Time body.
 */
import React from 'react';
import {Text} from 'react-native';
import {act, fireEvent, screen} from '@testing-library/react-native';
import '../../../../../src/i18n';
import {ReportsScreen} from '../../../../../src/features/reports/screens/ReportsScreen';
import {TimeReportBody} from '../../../../../src/features/time/screens/TimeReportBody';
import {weekStartPreference} from '../../../../../src/platform/weekStart';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';

jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

const PhoneBody = () => <Text>The phone page</Text>;

jest.setTimeout(60_000);

const settle = () => act(() => jest.advanceTimersByTimeAsync(300));

let weekStart: ReturnType<typeof weekStartPreference.get>;
beforeEach(async () => {
  jest.useFakeTimers({now: new Date(2026, 10, 16, 9), advanceTimers: true}); // a Monday
  weekStart = weekStartPreference.get();
  weekStartPreference.set('monday');
  await seedAccounts();
});
afterEach(() => {
  weekStartPreference.set(weekStart);
  jest.useRealTimers();
});

const page = (params?: {week: '2026-11-09'} | {view: 'phone'}) => (
  <ReportsScreen timeBody={TimeReportBody} phoneBody={PhoneBody} params={params} />
);
const pick = async (tab: string) => {
  await fireEvent.press(screen.getByText(tab));
  await settle();
};
const week = (name: string) => screen.getByRole('header', {name});

it('opens on Time at that week the first time', async () => {
  await renderInApp(page({week: '2026-11-09'}));
  await settle();
  expect(week('Last week')).toBeOnTheScreen();
});

it('and when Stats was open before, each time it is asked; a tab picked by hand is this week again', async () => {
  await renderInApp(page());
  await settle();
  expect(screen.getByTestId('reports-scroll')).toBeOnTheScreen();
  await screen.rerender(page({week: '2026-11-09'}));
  await settle();
  expect(week('Last week')).toBeOnTheScreen();
  await pick('Money');
  await pick('Time');
  expect(week('This week')).toBeOnTheScreen();
  await screen.rerender(page({week: '2026-11-09'}));
  await settle();
  expect(week('Last week')).toBeOnTheScreen();
});

it('Today’s screen time opens the Phone page; where there is none, Money', async () => {
  await renderInApp(page({view: 'phone'}));
  await settle();
  expect(screen.getByText('The phone page')).toBeOnTheScreen();
  await screen.rerender(<ReportsScreen timeBody={TimeReportBody} params={{view: 'phone'}} />);
  await settle();
  expect(screen.queryByText('Phone')).toBeNull();
  expect(screen.getByTestId('reports-scroll')).toBeOnTheScreen();
});
