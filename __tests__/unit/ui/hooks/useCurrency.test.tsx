/** The user's currency for whoever writes an amount: one object until the currency itself changes. */
import {act} from '@testing-library/react-native';
import {store} from '../../../../src/store/store';
import {fetchCurrency} from '../../../../src/store/slices/currencyDataSlice';
import {getCurrencyByUserId, updateCurrencyById} from '../../../../src/data/services/currencyService';
import {useCurrency} from '../../../../src/ui/hooks/useCurrency';
import {seedAccounts} from '../../../harness/accountsSeed';
import {renderHookInApp} from '../../../harness/render';

it('gives the code and the symbol, the same object until they change', async () => {
  const {userId} = await seedAccounts();
  const {result, rerender} = await renderHookInApp(useCurrency);
  const rupees = result.current;
  expect(rupees).toEqual({code: 'INR', symbol: '₹'});
  await rerender(undefined);
  expect(result.current).toBe(rupees);
  const currency = await getCurrencyByUserId(userId);
  await act(async () => {
    await updateCurrencyById(currency?.id ?? '', {code: 'EUR', symbol: '€', name: 'Euro'});
    await store.dispatch(fetchCurrency());
  });
  expect(result.current).toEqual({code: 'EUR', symbol: '€'});
});
