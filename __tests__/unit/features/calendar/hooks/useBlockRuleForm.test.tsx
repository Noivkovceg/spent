/** What a new line of the week starts with, and a save that fails keeps the page and can be tried again. */
import {act} from '@testing-library/react-native';
import {useBlockRuleForm} from '../../../../../src/features/calendar/hooks/useBlockRuleForm';
import * as blocks from '../../../../../src/data/services/blockService';
import {goBack} from '../../../../../src/platform/navigationUtils';
import {dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {TODAY, at, calendarEnglish} from '../../../../harness/calendarSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));
jest.mock('../../../../../src/ui/context/DialogContext', () =>
  require('../../../../harness/mocks/dialogs').dialogContextMock(),
);

beforeEach(() => {
  jest.useFakeTimers({now: at('12:00'), advanceTimers: true});
  setMockUses24HourClock(true);
  setMockTranslations(calendarEnglish());
});
afterEach(() => {
  jest.restoreAllMocks();
  resetLocalizeMock();
  setMockTranslations({});
  jest.useRealTimers();
});
beforeEach(() => {
  resetDialogs();
  jest.mocked(goBack).mockClear();
});

const open = async (opening = {}) =>
  (await renderHookInApp(() => useBlockRuleForm({rule: null, rules: []}, opening, TODAY))).result;

it('is an hour from the time it was asked for, over midnight too', async () => {
  await seedAccounts();
  expect((await open()).current).toMatchObject({startMinute: 540, endMinute: 600, ready: false});
  expect((await open({startMinute: 1410})).current).toMatchObject({startMinute: 1410, endMinute: 30});
});

it('stays open when it could not be saved, and saves once on the next try', async () => {
  const {userId} = await seedAccounts();
  const form = await open();
  await act(async () => form.current.setTitle('School'));
  jest.spyOn(blocks, 'createBlockRule').mockRejectedValueOnce(new Error('disk full'));
  await act(async () => form.current.save());
  expect(dialogsSaid()).toHaveLength(1);
  expect(goBack).not.toHaveBeenCalled();
  await act(async () => {
    await Promise.all([form.current.save(), form.current.save()]);
  });
  expect(goBack).toHaveBeenCalledTimes(1);
  expect(await blocks.getBlockRules(userId)).toHaveLength(1);
});
