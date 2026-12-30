/** How a month stands beside the one before, in words. */
import '../../../../../src/i18n';
import {moneyPeriods} from '../../../../../src/domain/moneyReport';
import {useChangeWords} from '../../../../../src/features/reports/hooks/useChangeWords';
import {renderHookInApp} from '../../../../harness/render';

it('says when only the same days are compared', async () => {
  const {result} = await renderHookInApp(() => useChangeWords());
  const going = moneyPeriods('2026-11', 1, '2026-11-06');
  const over = moneyPeriods('2026-10', 1, '2026-11-06');
  expect(result.current(90, going)).toMatch(/90 more than the month before by this day$/);
  expect(result.current(-90, going)).toMatch(/90 less than the month before by this day$/);
  expect(result.current(90, over)).toMatch(/90 more than the month before$/);
  expect(result.current(-90, over)).toMatch(/90 less than the month before$/);
  expect(result.current(0, over)).not.toMatch(/0/);
});
