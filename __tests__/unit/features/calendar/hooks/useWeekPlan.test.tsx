/** The lines of the week that hold from today on, and adding the usual ones: once, or not at all. */
import {act, waitFor} from '@testing-library/react-native';
import {useWeekPlan} from '../../../../../src/features/calendar/hooks/useWeekPlan';
import * as blocks from '../../../../../src/data/services/blockService';
import {dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {TODAY, at, calendarEnglish, seedWeek} from '../../../../harness/calendarSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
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
beforeEach(resetDialogs);

const open = async () => {
  const {result} = await renderHookInApp(() => useWeekPlan(TODAY));
  await waitFor(() => expect(result.current.rules).not.toBeNull());
  return result;
};

it('leaves out a line that has ended', async () => {
  const {userId} = await seedAccounts();
  const {lunch} = await seedWeek(userId);
  await blocks.endBlockRule(lunch, TODAY);
  const result = await open();
  expect(result.current.rules?.map(rule => rule.title).sort()).toEqual(['Commute', 'Sleep', 'Work']);
});

it('two taps add the examples once', async () => {
  await seedAccounts();
  const result = await open();
  const {addExamples, examples} = result.current;
  await act(async () => {
    await Promise.all([addExamples(examples), addExamples(examples)]);
  });
  await waitFor(() => expect(result.current.rules).toHaveLength(4));
});

it('says so when one could not be saved', async () => {
  await seedAccounts();
  const result = await open();
  jest.spyOn(blocks, 'createBlockRule').mockRejectedValueOnce(new Error('disk full'));
  await act(async () => result.current.addExamples(result.current.examples));
  expect(dialogsSaid()).toEqual([expect.stringContaining("This couldn't be saved.")]);
});
