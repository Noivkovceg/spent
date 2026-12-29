/** What springs and sparks go by (Spent): news, not what was so already. */
import {renderHook} from '@testing-library/react-native';
import {useTurnedOn} from '../../../../src/ui/hooks/useTurnedOn';

it('counts the times it turned on, not that it was on to begin with', async () => {
  const {result, rerender} = await renderHook(({on}: {on: boolean}) => useTurnedOn(on), {initialProps: {on: true}});
  expect(result.current).toBe(0);
  await rerender({on: false});
  expect(result.current).toBe(0);
  await rerender({on: true});
  await rerender({on: true});
  expect(result.current).toBe(1);
});
