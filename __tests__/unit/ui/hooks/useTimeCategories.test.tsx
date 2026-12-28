/** The category a task or a stretch of time is drawn with (Spent, stage 1); an archived one still is. */
import {act} from '@testing-library/react-native';
import {useTimeCategories} from '../../../../src/ui/hooks/useTimeCategories';
import {store} from '../../../../src/store/store';
import {fetchCategories} from '../../../../src/store/slices/categoryDataSlice';
import {softDeleteCategoryById} from '../../../harness/services';
import {seedAccounts} from '../../../harness/accountsSeed';
import {renderHookInApp} from '../../../harness/render';

jest.mock('react-i18next', () => require('../../../harness/mocks/reactI18next'));

it('finds it by its id, archived or not, and nothing for none or one that is gone', async () => {
  const {snacks} = await seedAccounts();
  const {result} = await renderHookInApp(() => useTimeCategories());
  const drawn = {id: snacks, name: 'Snacks', icon: 'utensils', color: '#111111'};
  expect(result.current(snacks)).toEqual(drawn);
  expect(result.current(null)).toBeUndefined();
  expect(result.current('gone')).toBeUndefined();
  await softDeleteCategoryById(snacks);
  await act(async () => {
    await store.dispatch(fetchCategories());
  });
  expect(result.current(snacks)).toEqual(drawn);
});
