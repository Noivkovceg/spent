/** How the review writes its figures and names (Spent, stage 4). */
import '../../../../../src/i18n';
import {useSay} from '../../../../../src/features/review/hooks/useSay';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

it('writes amounts in the user’s currency, lengths of time, and a category by its name or as none', async () => {
  const {snacks} = await seedAccounts();
  const {result, rerender} = await renderHookInApp(useSay);
  const say = result.current;
  expect(say.amount(1250)).toBe('₹1,250');
  expect(say.length(5_400_000)).toBe('1 h 30 min');
  expect(say.category(snacks)).toBe('Snacks');
  expect(say.category(null)).toBe('No category');
  expect(say.category('deleted long ago')).toBe('No category');
  // One object until something in it changes: rows that get it do not draw again.
  await rerender(undefined);
  expect(result.current).toBe(say);
});
