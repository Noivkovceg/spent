/** The currency an entry is made in, its rate, and what it comes to in the user's own (schema v9). */
import {act} from '@testing-library/react-native';
import {SheetManager} from 'react-native-actions-sheet';
import {usePaidIn} from '../../../../src/ui/hooks/usePaidIn';
import {seedAccounts} from '../../../harness/accountsSeed';
import {renderHookInApp} from '../../../harness/render';

jest.mock('react-i18next', () => require('../../../harness/mocks/reactI18next'));

const EUROS = {currency: 'EUR', amount: 12.5, rate: 21};
let show: jest.SpyInstance;
beforeEach(async () => {
  await seedAccounts(); // the user's own currency is INR
  show = jest.spyOn(SheetManager, 'show').mockResolvedValue(undefined as never);
});
afterEach(() => show.mockRestore());

const choose = async (code: string) => {
  const [, {payload}] = show.mock.lastCall as [string, {payload: {onSelect: (c: {code: string}) => void}}];
  await act(async () => payload.onSelect({code}));
};

it('says nothing of another currency until one is picked', async () => {
  const {result} = await renderHookInApp(() => usePaidIn());
  expect(result.current.currency).toBeUndefined();
  expect(result.current.fields).toEqual({currency: '', rate: ''});
  expect(result.current.inOwn('250')).toBe(250);
  expect(result.current.paidIn('250')).toBeNull();
});

it('converts once the rate is known, and not before', async () => {
  const {result} = await renderHookInApp(() => usePaidIn());
  await act(async () => result.current.pick());
  await choose('USD');
  expect(result.current.currency?.symbol).toBe('$');
  expect(result.current.inOwn('20')).toBeNaN();
  expect(result.current.paidIn('20')).toBeNull();
  await act(async () => result.current.setRate('19.5'));
  expect(result.current.inOwn('20')).toBe(390);
  expect(result.current.paidIn('20')).toEqual({currency: 'USD', amount: 20, rate: 19.5});
  expect(result.current.fields).toEqual({currency: 'USD', rate: '19.5'});
});

it('opens on what a saved entry was made in; the same currency picked again keeps its rate', async () => {
  const {result} = await renderHookInApp(() => usePaidIn(EUROS));
  expect(result.current.fields).toEqual({currency: 'EUR', rate: '21'});
  await act(async () => result.current.pick());
  await choose('EUR');
  expect(result.current.rate).toBe('21');
  await choose('INR');
  expect(result.current.currency).toBeUndefined();
  expect(result.current.inOwn('12.5')).toBe(12.5);
});

it('takes what the other side of the add form had', async () => {
  const {result} = await renderHookInApp(() => usePaidIn(undefined, {currency: 'USD', rate: '19'}));
  expect(result.current.inOwn('2')).toBe(38);
});

it('an entry made in what is now the user’s own currency is simply in it', async () => {
  const {result} = await renderHookInApp(() => usePaidIn({currency: 'INR', amount: 100, rate: 2}));
  expect(result.current.currency).toBeUndefined();
  expect(result.current.inOwn('200')).toBe(200);
});
