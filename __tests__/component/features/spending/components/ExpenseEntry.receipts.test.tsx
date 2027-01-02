/**
 * A payment's receipt, photographed from its form (Spent): saved with it, there again on an edit, and taken
 * off it. Real LokiJS database, real form; the camera is a stand-in.
 */
import React from 'react';
import {act, fireEvent, screen} from '@testing-library/react-native';
import {SheetManager} from 'react-native-actions-sheet';
import {photoName} from '../../../../harness/diaryEntry';
import {store} from '../../../../../src/store/store';
import {resetSession} from '../../../../../src/store/rootReducer';
import {fetchUserData} from '../../../../../src/store/slices/userIdSlice';
import {fetchCurrency} from '../../../../../src/store/slices/currencyDataSlice';
import {fetchCategories} from '../../../../../src/store/slices/categoryDataSlice';
import {ExpenseEntry} from '../../../../../src/features/spending/components/ExpenseEntry';
import * as services from '../../../../harness/services';
import {renderInApp} from '../../../../harness/render';
import {periodFor, periodKeyOf} from '../../../../../src/domain/period';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));
const mockTake = jest.fn();
jest.mock('../../../../../src/data/photos', () => ({
  hasPhotos: () => true,
  takePhoto: () => mockTake(),
  clearPhotos: async () => undefined,
}));
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));

let userId = '';

beforeEach(async () => {
  await services.deleteAllData();
  store.dispatch(resetSession());
  userId = await services.createUser('Ravi', '');
  await services.createCurrency('INR', '₹', 'Indian Rupee', userId);
  await services.createCategory('Tiffin', userId, 'pizza', '#111111', 'expense');
  await store.dispatch(fetchUserData());
  await store.dispatch(fetchCurrency());
  await store.dispatch(fetchCategories());
});

const settle = () => act(() => new Promise<void>(resolve => setTimeout(resolve, 0)));
const thisMonth = () => services.getAllExpensesByMonth(userId, periodFor(periodKeyOf(new Date())));

const photo = (figure: number) => ({name: photoName(figure), width: 3, height: 4});
/** Takes the picture the camera would give. */
const takeOne = async (figure: number) => {
  mockTake.mockResolvedValue({photos: [photo(figure)], failed: 0});
  const sheet = jest.spyOn(SheetManager, 'show').mockResolvedValue(undefined as never);
  await fireEvent.press(screen.getByTestId('receipt-row'));
  const payload = sheet.mock.calls.at(-1)?.[1]?.payload as {extraActions: Array<{name: string; onPress: () => void}>};
  await act(async () => payload.extraActions.find(({name}) => name === 'take')?.onPress());
  await settle();
};

it('a photo taken while adding is saved with the payment', async () => {
  await renderInApp(<ExpenseEntry />);
  await settle();
  await fireEvent.changeText(screen.getByLabelText('transaction.amountLabel'), '250');
  await fireEvent.press(screen.getByText('Tiffin'));
  await takeOne(1);
  await takeOne(2);
  expect(screen.getByTestId('open-photo-1')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('transaction.addAmount'));
  await settle();
  expect((await thisMonth()).map(({receipts}) => receipts)).toEqual([[photo(1), photo(2)]]);
});

it('an edit shows it; taken off, it is off the payment once saved', async () => {
  const category = (await services.getAllCategoriesByUserId(userId, 'expense'))[0];
  const id = await services.createExpense(userId, 'Lunch', 250, '', category?.id ?? '', '2026-11-05T10:00:00', {
    receipts: [photo(1)],
  });
  const editing = await services.getExpenseById(id);
  await renderInApp(<ExpenseEntry editing={editing ?? undefined} />);
  await settle();
  await fireEvent.press(screen.getByTestId('open-photo-0'));
  await fireEvent.press(screen.getByTestId('remove-photo'));
  await settle();
  expect(screen.queryByTestId('open-photo-0')).toBeNull();
  await fireEvent.press(screen.getByText('common.update'));
  await settle();
  expect(await services.getExpenseById(id)).not.toHaveProperty('receipts');
});

it('a payment edited for something else keeps it', async () => {
  const category = (await services.getAllCategoriesByUserId(userId, 'expense'))[0];
  const id = await services.createExpense(userId, 'Lunch', 250, '', category?.id ?? '', '2026-11-05T10:00:00', {
    receipts: [photo(1)],
  });
  await services.updateExpenseById(id, undefined, 'Dinner');
  expect(await services.getExpenseById(id)).toMatchObject({title: 'Dinner', receipts: [photo(1)]});
});
