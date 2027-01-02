/** While amounts are hidden the pages get dots; a form and a shared report still get the sum. */
import {act} from '@testing-library/react-native';
import {amountsHiddenPreference} from '../../../../src/platform/hiddenAmounts';
import {useReportWords} from '../../../../src/features/reports/hooks/useReportWords';
import {useFormatAmount} from '../../../../src/ui/hooks/useFormatAmount';
import {renderHookInApp} from '../../../harness/render';

afterEach(() => amountsHiddenPreference.set(false));

it('hides on the pages at once, never in a form or a report', async () => {
  const view = await renderHookInApp(() => ({
    page: useFormatAmount()(1234),
    form: useFormatAmount({evenHidden: true})(1234),
    report: useReportWords().format.money(1234),
  }));
  const open = view.result.current.page;
  expect(open).toMatch(/1.?234/);
  await act(async () => amountsHiddenPreference.set(true));
  expect(view.result.current.page).toMatch(/••••/);
  expect(view.result.current.page).not.toMatch(/\d/);
  expect(view.result.current.form).toBe(open);
  expect(view.result.current.report).toBe(open);
});
