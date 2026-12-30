/**
 * A timer that runs is in sight on every tab: Today has it on its own card, the others a strip over the
 * tab bar that opens Today and stops it. The real HomeStack with every screen blank.
 */
import React from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {fireEvent, screen, waitFor} from '@testing-library/react-native';
import {startTimer} from '../../../src/data/services/timeService';
import {getRunningEntry} from '../../harness/runningEntry';
import {HomeStack} from '../../../src/navigation/HomeStack';
import {seedAccounts} from '../../harness/accountsSeed';
import {renderInApp} from '../../harness/render';

jest.mock('react-i18next', () => require('../../harness/mocks/reactI18next'));
jest.mock('../../../src/pro/entitlementStore', () => require('../../harness/mocks/entitlement').entitlementStoreMock());
jest.mock('../../../src/navigation/ProAnnouncements', () => ({ProAnnouncements: () => null}));
jest.mock('../../../src/navigation/proLinks', () => ({
  ...jest.requireActual('../../../src/navigation/proLinks'),
  isProRoute: (name?: string) => name === 'FakeProScreen',
}));
jest.mock('../../../src/navigation/ProStack', () => {
  const {Text: T} = require('react-native');
  return {PRO_SCREENS: [{name: 'FakeProScreen', component: () => <T>a Pro screen</T>}]};
});
// Every real screen is blank here: this suite is about which routes exist.
jest.mock('../../../src/features/spending/screens/HomeScreen', () => ({HomeScreen: () => null}));
jest.mock('../../../src/navigation/PlanStack', () => require('../../harness/mocks/planStack').blankPlanStack());
jest.mock('../../../src/features/time/screens/TimeEntryScreen', () => ({TimeEntryScreen: () => null}));
jest.mock('../../../src/features/time/screens/TaskScreen', () => ({TaskScreen: () => null}));
jest.mock('../../../src/features/money/screens/DebtsScreen', () => ({DebtsScreen: () => null}));
jest.mock('../../../src/features/reports/screens/ReportsScreen', () => ({ReportsScreen: () => null}));
jest.mock('../../../src/features/money/screens/MoneyScreen', () => ({MoneyScreen: () => null}));
jest.mock('../../../src/features/categories/screens/CategoryScreen', () => ({CategoryScreen: () => null}));
jest.mock('../../../src/features/settings/screens/SettingsScreen', () => ({SettingsScreen: () => null}));
jest.mock('../../../src/features/settings/screens/DiagnosticsScreen', () => ({DiagnosticsScreen: () => null}));
jest.mock('../../../src/features/pro/screens/WhatsNewScreen', () => ({WhatsNewScreen: () => null}));
jest.mock('../../../src/features/widgets/screens/QuickAddScreen', () => ({QuickAddScreen: () => null}));
jest.mock('../../../src/features/spending/screens/UpdateTransactionScreen', () => ({
  UpdateTransactionScreen: () => null,
}));
jest.mock('../../../src/features/spending/screens/RefundScreen', () => ({RefundScreen: () => null}));
jest.mock('../../../src/navigation/AddEntryScreen', () => ({
  AddTransactionsScreen: () => null,
  AddIncomeScreen: () => null,
}));
jest.mock('../../../src/features/money/screens/UpdateIncomeScreen', () => ({UpdateIncomeScreen: () => null}));
jest.mock('../../../src/features/categories/screens/AddCategoryScreen', () => ({AddCategoryScreen: () => null}));
jest.mock('../../../src/features/categories/screens/UpdateCategoryScreen', () => ({UpdateCategoryScreen: () => null}));
jest.mock('../../../src/features/money/screens/AddDebtorScreen', () => ({AddDebtorScreen: () => null}));
jest.mock('../../../src/features/money/screens/IndividualDebtsScreen', () => ({IndividualDebtsScreen: () => null}));
jest.mock('../../../src/features/money/screens/AddDebtsScreen', () => ({AddDebtsScreen: () => null}));
jest.mock('../../../src/features/money/screens/UpdateDebtScreen', () => ({UpdateDebtScreen: () => null}));
jest.mock('../../../src/features/spending/screens/EverydayTransactionScreen', () => ({
  EverydayTransactionScreen: () => null,
}));
jest.mock('../../../src/features/spending/screens/CategoryTransactionScreen', () => ({
  CategoryTransactionScreen: () => null,
}));
jest.mock('../../../src/features/money/screens/UpdateDebtorScreen', () => ({UpdateDebtorScreen: () => null}));

it('the strip is on every tab but Today, and stops the timer', async () => {
  const {userId} = await seedAccounts();
  await startTimer(userId, {title: 'Reading'});
  await renderInApp(
    <NavigationContainer>
      <HomeStack />
    </NavigationContainer>,
  );
  expect(screen.queryByText('Reading')).toBeNull();
  await fireEvent.press(screen.getByRole('tab', {name: 'tabs.money'}));
  expect(await screen.findByText('Reading')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', {name: /^time\.runningOpen/}));
  expect(screen.queryByText('Reading')).toBeNull();
  await fireEvent.press(screen.getByRole('tab', {name: 'tabs.stats'}));
  await fireEvent.press(await screen.findByRole('button', {name: /^time\.stopOf/}));
  await waitFor(() => expect(screen.queryByText('Reading')).toBeNull());
  expect(await getRunningEntry(userId)).toBeNull();
});
