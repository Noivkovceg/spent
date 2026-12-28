/** A block of one day: its end always follows its start, and a save that fails keeps the page. */
import {act} from '@testing-library/react-native';
import {useBlockForm, type BlockSubject} from '../../../../../src/features/calendar/hooks/useBlockForm';
import * as blocks from '../../../../../src/data/services/blockService';
import {goBack} from '../../../../../src/platform/navigationUtils';
import {dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {TODAY, at, calendarEnglish, seedCalendar} from '../../../../harness/calendarSeed';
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
  jest.useFakeTimers({now: at('20:00'), advanceTimers: true});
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

const NEW: BlockSubject = {rule: null, block: null, rules: []};
const open = async (subject = NEW, startMinute?: number) =>
  (await renderHookInApp(() => useBlockForm(TODAY, subject, startMinute))).result;

it('an end before the start is on the next day, and moving the start keeps the end after it', async () => {
  await seedCalendar();
  const form = await open(NEW, 1320);
  expect(form.current).toMatchObject({startAt: at('22:00'), endAt: at('23:00')});
  await act(async () => form.current.setEndMinute(60));
  expect(form.current.endAt).toBe(at('01:00', '2026-11-07'));
  await act(async () => form.current.pickStart(30));
  expect(form.current.endAt).toBeGreaterThan(form.current.startAt);
});

it('a line of the week opens as planned; one like it takes its name and colour', async () => {
  const {userId, rules} = await seedCalendar();
  const week = await blocks.getBlockRules(userId);
  const work = week.find(rule => rule.id === rules.work);
  if (!work) {
    throw new Error('no work');
  }
  const planned = await open({rule: work, block: null, rules: week});
  expect(planned.current).toMatchObject({title: 'Work', startAt: at('09:00'), endAt: at('18:00')});
  const extra = await open({...NEW, rules: week});
  expect(week.map(rule => rule.color)).not.toContain(extra.current.color);
  await act(async () => extra.current.beLike(work));
  expect(extra.current).toMatchObject({title: 'Work', color: work.color});
});

it('stays open when it could not be saved, and saves on the next try', async () => {
  const {userId} = await seedCalendar();
  const form = await open();
  await act(async () => form.current.setTitle('Party'));
  jest.spyOn(blocks, 'createBlock').mockRejectedValueOnce(new Error('disk full'));
  await act(async () => form.current.save());
  expect(dialogsSaid()).toHaveLength(1);
  expect(goBack).not.toHaveBeenCalled();
  await act(async () => form.current.save());
  expect(goBack).toHaveBeenCalledTimes(1);
  expect(await blocks.getBlocks(userId, TODAY, TODAY)).toHaveLength(1);
});
