/** The page goes up to its timers when one was started from further down, and stays where it is otherwise. */
import {renderHook} from '@testing-library/react-native';
import {useShowStarted} from '../../../../../src/features/time/hooks/useShowStarted';

it('goes there for one just started, not for those found running, one stopped, or a day gone by', async () => {
  const show = jest.fn();
  const {rerender} = await renderHook(
    ({ids}: {ids: string[] | null}) => useShowStarted(ids?.map(id => ({id})) ?? null, show),
    {initialProps: {ids: null as string[] | null}},
  );
  await rerender({ids: ['walk']}); // read for the first time
  expect(show).not.toHaveBeenCalled();
  await rerender({ids: ['tea', 'walk']});
  expect(show).toHaveBeenCalledTimes(1);
  await rerender({ids: ['walk']}); // tea was stopped
  await rerender({ids: null}); // yesterday's page
  await rerender({ids: ['walk']});
  expect(show).toHaveBeenCalledTimes(1);
  await rerender({ids: ['tea', 'walk']}); // gone on with
  expect(show).toHaveBeenCalledTimes(2);
});
