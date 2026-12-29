/**
 * Paying in another currency (schema v9): the amount's currency is a tap away; in another one the form
 * asks what one of it is worth, says what that comes to, and saves both. Real store, services and
 * LokiJS database.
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
import type {EntryCarry} from '../../../../../src/ui/quickAddDraft';
import * as services from '../../../../harness/services';
import {renderInApp} from '../../../../harness/render';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {periodFor, periodKeyOf} from '../../../../../src/domain/period';
import {getISODateTime} from '../../../../../src/domain/dates';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));

interface PickerPayload {
  first: string[];
  selectedCurrency?: {code: string};
  onSelect: (currency: {code: string; name: string; symbol: string}) => void;
}

let userId = '';
let food = '';
let show: jest.SpyInstance;

beforeEach(async () => {
  await services.deleteAllData();
  store.dispatch(resetSession());
  userId = await services.createUser('Asha', '');
  await services.createCurrency('TMT', 'm', 'Turkmenistani Manat', userId);
  food = await services.createCategory('Tiffin', userId, 'pizza', '#111111', 'expense');
  await store.dispatch(fetchUserData());
  await store.dispatch(fetchCurrency());
  await store.dispatch(fetchCategories());
  setMockTranslations({
    'transaction.addAmount': 'Add {{amount}}',
    'paidIn.pickSpoken': 'Currency {{code}}',
    'paidIn.rateLabel': '1 {{code}} in {{own}}',
    'paidIn.countedAs': 'Counted as {{amount}}',
  });
  show = jest.spyOn(SheetManager, 'show').mockResolvedValue(undefined as never);
});
afterEach(() => {
  setMockTranslations({});
  show.mockRestore();
});

const settle = () => act(() => new Promise<void>(resolve => setTimeout(resolve, 0)));
const thisMonth = () => services.getAllExpensesByMonth(userId, periodFor(periodKeyOf(new Date())));
/** The text as a reader sees it: a formatter's no-break space is a space. */
const plain = (testID: string) =>
  JSON.stringify(screen.getByTestId(testID).props['children'] ? screen.toJSON() : null).replace(/\u00a0/g, ' ');

/** Opens the picker from the amount's own button and picks there; hands back what the picker was given. */
const pick = async (code: string): Promise<PickerPayload> => {
  await fireEvent.press(screen.getByTestId('paid-in-pick'));
  const [sheet, options] = show.mock.lastCall as [string, {payload: PickerPayload}];
  expect(sheet).toBe('currency-picker-sheet');
  await act(async () => options.payload.onSelect({code, name: code, symbol: code}));
  return options.payload;
};

it('is in the user’s own currency until they say otherwise, and saves as before', async () => {
  await renderInApp(<ExpenseEntry />);
  await settle();
  expect(screen.getByRole('button', {name: 'Currency TMT'})).toBeTruthy();
  expect(screen.queryByTestId('paid-in-rate')).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('transaction.amountLabel'), '61');
  await fireEvent.press(screen.getByText('Tiffin'));
  await fireEvent.press(screen.getByText(/^Add TMT\s61$/));
  await settle();
  expect((await thisMonth()).map(e => [e.amount, e.paidIn])).toEqual([[61, null]]);
});

it('in dollars it asks the rate, says what it comes to, and saves the dollars beside it', async () => {
  await renderInApp(<ExpenseEntry />);
  await settle();
  const {first, selectedCurrency} = await pick('USD');
  // The user's own first, so going back is as easy as going there.
  expect(first.slice(0, 2)).toEqual(['TMT', 'USD']);
  expect(selectedCurrency?.code).toBe('TMT');
  expect(screen.getByRole('button', {name: 'Currency USD'})).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('transaction.amountLabel'), '20');
  await fireEvent.press(screen.getByText('Tiffin'));
  // No rate yet: nothing can be counted, so nothing can be saved, and the form says what to type.
  expect(screen.getByText('paidIn.rateHint')).toBeTruthy();
  await fireEvent.press(screen.getByText('common.add'));
  await settle();
  expect(await thisMonth()).toEqual([]);
  await fireEvent.changeText(screen.getByLabelText('1 USD in TMT'), '19.5');
  expect(plain('paid-in-line')).toContain('Counted as TMT 390');
  await fireEvent.press(screen.getByText(/^Add TMT\s390$/));
  await settle();
  expect((await thisMonth()).map(e => [e.amount, e.paidIn])).toEqual([
    [390, {currency: 'USD', amount: 20, rate: 19.5}],
  ]);
});

it('remembers the last rate, and going back to the own currency drops it', async () => {
  const paidIn = {currency: 'USD', amount: 5, rate: 19.7};
  await services.createExpense(userId, 'App', 98.5, '', food, getISODateTime(), {paidIn});
  await renderInApp(<ExpenseEntry />);
  await settle();
  await pick('USD');
  expect(screen.getByLabelText('1 USD in TMT').props['value']).toBe('19.7');
  const {selectedCurrency} = await pick('TMT');
  expect(selectedCurrency?.code).toBe('USD');
  expect(screen.queryByTestId('paid-in-rate')).toBeNull();
});

it('an edit opens on the dollars and their rate, and a new amount is converted again', async () => {
  await services.createExpense(userId, 'App', 390, '', food, getISODateTime(), {
    paidIn: {currency: 'USD', amount: 20, rate: 19.5},
  });
  const [editing] = await thisMonth();
  await renderInApp(<ExpenseEntry editing={editing} />);
  await settle();
  const amount = screen.getByLabelText('transaction.amountLabel');
  expect(amount.props['value']).toBe('20');
  expect(screen.getByLabelText('1 USD in TMT').props['value']).toBe('19.5');
  await fireEvent.changeText(amount, '30');
  await fireEvent.press(screen.getByText('common.update'));
  await settle();
  expect((await thisMonth()).map(e => [e.amount, e.paidIn?.amount])).toEqual([[585, 30]]);
});

it('the switch to Money in carries the currency and its rate: 20 dollars never arrive as 20 manat', async () => {
  const carried: EntryCarry[] = [];
  await renderInApp(<ExpenseEntry onSwitchKind={carry => carried.push(carry)} />);
  await settle();
  await pick('USD');
  await fireEvent.changeText(screen.getByLabelText('transaction.amountLabel'), '20');
  await fireEvent.changeText(screen.getByLabelText('1 USD in TMT'), '19.5');
  await fireEvent.press(screen.getByText('money.received'));
  expect(carried[0]?.now).toMatchObject({amount: '20', currency: 'USD', rate: '19.5'});
  expect(carried[0]?.opened).toMatchObject({amount: '', currency: '', rate: ''});
});
