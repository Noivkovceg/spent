/**
 * What this person pays for again and again, on an empty Add spent form: one tap fills the title, the
 * amount, the category and the account, and nothing is saved until Add. Real store, services and LokiJS
 * database.
 */
import React from 'react';
import {act, fireEvent, screen} from '@testing-library/react-native';
import {SheetManager} from 'react-native-actions-sheet';
import {store} from '../../../../../src/store/store';
import {resetSession} from '../../../../../src/store/rootReducer';
import {fetchUserData} from '../../../../../src/store/slices/userIdSlice';
import {fetchCurrency} from '../../../../../src/store/slices/currencyDataSlice';
import {fetchCategories} from '../../../../../src/store/slices/categoryDataSlice';
import {ExpenseEntry} from '../../../../../src/features/spending/components/ExpenseEntry';
import {createAccount, setAccountArchived} from '../../../../../src/data/services/accountService';
import {softDeleteCategoryById} from '../../../../../src/data/services/categoryService';
import {getExpenseAccountId} from '../../../../../src/data/services/expenseService';
import {defaultAccountId} from '../../../../../src/data/database/defaultAccount';
import {resetEntitlement, setEntitlement} from '../../../../harness/mocks/entitlement';
import * as services from '../../../../harness/services';
import {renderInApp} from '../../../../harness/render';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {periodFor, periodKeyOf} from '../../../../../src/domain/period';
import {shiftIsoDay, todayIsoDay} from '../../../../../src/domain/dates';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('../../../../../src/pro/entitlementStore', () =>
  require('../../../../harness/mocks/entitlement').entitlementStoreMock(),
);

let userId = '';
let transport = '';
let card = '';

beforeEach(async () => {
  await services.deleteAllData();
  store.dispatch(resetSession());
  userId = await services.createUser('Asha', '');
  await services.createCurrency('TMT', 'm', 'Turkmenistani Manat', userId);
  transport = await services.createCategory('Transport', userId, 'bus', '#111111', 'expense');
  await services.createCategory('Tiffin', userId, 'utensils', '#222222', 'expense');
  card = await createAccount(userId, {
    name: 'Bank card',
    type: 'bank',
    openingBalance: 0,
    openingDate: null,
    icon: 'landmark',
    color: '#224466',
  });
  await store.dispatch(fetchUserData());
  await store.dispatch(fetchCurrency());
  await store.dispatch(fetchCategories());
  await act(async () => setEntitlement({state: 'subscribed'}));
  setMockTranslations({
    'transaction.addAmount': 'Add {{amount}}',
    'transaction.usualSpoken': 'Fill in {{title}}, {{amount}}',
    'paidIn.rateLabel': '1 {{code}} in {{own}}',
  });
});
afterEach(async () => {
  setMockTranslations({});
  await act(async () => resetEntitlement());
  jest.restoreAllMocks();
});

const settle = () => act(() => new Promise<void>(resolve => setTimeout(resolve, 0)));
/** The same thing three times this month and last; `more` goes to every one of them. */
const often = async (title: string, amount: number, more: Parameters<typeof services.createExpense>[6] = {}) => {
  for (const days of [1, 2, 3]) {
    const day = shiftIsoDay(todayIsoDay(), -days);
    await services.createExpense(userId, title, amount, '', transport, `${day}T09:00:00`, more);
  }
};
const open = async (props: React.ComponentProps<typeof ExpenseEntry> = {}) => {
  await renderInApp(<ExpenseEntry {...props} />);
  await settle();
};
/** Their names as a screen reader says them; a formatter's no-break space is a space. */
const offered = () =>
  screen
    .queryAllByRole('button', {name: /^Fill in/})
    .map(chip => String(chip.props['accessibilityLabel']).replace(/\u00a0/g, ' '));
const chip = (title: string) => screen.getByRole('button', {name: new RegExp(`^Fill in ${title}`)});
const amountField = () => screen.getByLabelText('transaction.amountLabel');
const titleField = () => screen.getByLabelText('transaction.titleOptionalLabel');
const today = async () =>
  (await services.getAllExpensesByMonth(userId, periodFor(periodKeyOf(new Date())))).filter(
    expense => expense.date.slice(0, 10) === todayIsoDay(),
  );

it('a tap fills in the title, the amount, the category and the account, and Add saves them', async () => {
  await often('Taxi to the market', 25, {accountId: card});
  await open();
  expect(offered()).toEqual(['Fill in Taxi to the market, TMT 25']);
  await fireEvent.press(chip('Taxi to the market'));
  expect(amountField().props['value']).toBe('25');
  expect(titleField().props['value']).toBe('Taxi to the market');
  expect(screen.getByRole('button', {name: 'Transport', selected: true})).toBeTruthy();
  expect(screen.getByText('Bank card')).toBeTruthy();
  await settle();
  expect(await today()).toEqual([]);

  await fireEvent.press(screen.getByText(/^Add TMT\s25$/));
  await settle();
  const [saved] = await today();
  expect(saved).toMatchObject({title: 'Taxi to the market', amount: 25, categoryId: transport, paidIn: null});
  expect(saved && (await getExpenseAccountId(saved.id))).toBe(card);
});

it('nothing is offered to someone with nothing usual', async () => {
  await services.createExpense(userId, 'Taxi to the market', 25, '', transport, `${todayIsoDay()}T00:00:01`);
  await open();
  expect(offered()).toEqual([]);
  expect(screen.queryByTestId('usual-payments')).toBeNull();
});

it('another can be tapped instead, and an own amount or title sends the row away', async () => {
  await often('Taxi to the market', 25);
  await often('Taxi to the office', 20);
  await open();
  expect(offered()).toHaveLength(2);
  await fireEvent.press(chip('Taxi to the market'));
  await fireEvent.press(chip('Taxi to the office'));
  expect(amountField().props['value']).toBe('20');
  expect(chip('Taxi to the office').props['accessibilityState']).toEqual({selected: true});
  expect(chip('Taxi to the market').props['accessibilityState']).toEqual({selected: false});

  await fireEvent.changeText(amountField(), '30');
  expect(offered()).toEqual([]);
  // Only the row goes: what it filled in stays.
  expect(titleField().props['value']).toBe('Taxi to the office');
});

it('goes away on the first letter of a title typed by hand', async () => {
  await often('Taxi to the market', 25);
  await open();
  await fireEvent.changeText(titleField(), 'L');
  expect(offered()).toEqual([]);
});

it('one paid in dollars is offered, and filled in, as what it came to', async () => {
  await often('Hosting', 390, {paidIn: {currency: 'USD', amount: 20, rate: 19.5}});
  const show = jest.spyOn(SheetManager, 'show').mockResolvedValue(undefined as never);
  await open();
  // The form stood in dollars when the chip was tapped.
  await fireEvent.press(screen.getByTestId('paid-in-pick'));
  const {payload} = show.mock.lastCall?.[1] as {payload: {onSelect: (currency: {code: string}) => void}};
  await act(async () => payload.onSelect({code: 'USD'}));
  expect(screen.getByTestId('paid-in-rate')).toBeTruthy();
  await fireEvent.press(chip('Hosting, TMT\\s390'));
  expect(amountField().props['value']).toBe('390');
  expect(screen.queryByTestId('paid-in-rate')).toBeNull();
});

it('an archived category or account is not brought back: the form asks for one, and pays from the usual', async () => {
  await often('Taxi to the market', 25, {accountId: card});
  await setAccountArchived(card, true);
  await softDeleteCategoryById(transport);
  await store.dispatch(fetchCategories());
  await open();
  await fireEvent.press(chip('Taxi to the market'));
  expect(screen.queryByRole('button', {name: 'Transport'})).toBeNull();
  await fireEvent.press(screen.getByText('Tiffin'));
  await fireEvent.press(screen.getByText(/^Add TMT\s25$/));
  await settle();
  const [saved] = await today();
  expect(saved && (await getExpenseAccountId(saved.id))).toBe(defaultAccountId(userId));
});

it('an edit offers nothing, and neither does a form that opens with something in it', async () => {
  await often('Taxi to the market', 25);
  const [editing] = await services.getAllExpensesByMonth(
    userId,
    periodFor(periodKeyOf(shiftIsoDay(todayIsoDay(), -1))),
  );
  await open({editing});
  expect(offered()).toEqual([]);
  await screen.unmount();
  await open({draft: {title: '', amount: '350', categoryId: ''}});
  expect(offered()).toEqual([]);
});
