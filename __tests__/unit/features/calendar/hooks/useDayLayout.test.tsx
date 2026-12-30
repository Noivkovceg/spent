/** The day's one side or two: what was planned and never timed is only drawn once. */
import {useDayLayout, useSideLane, useTimeScale} from '../../../../../src/features/calendar/hooks/useDayLayout';
import {calendarDay, type CalendarRows} from '../../../../../src/domain/calendarDay';
import {PLAIN_TASK_PLAN, type TaskData} from '../../../../../src/domain/time';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {TODAY, at, calendarEnglish} from '../../../../harness/calendarSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));

beforeEach(() => {
  jest.useFakeTimers({now: at('15:00'), advanceTimers: true});
  setMockUses24HourClock(true);
  setMockTranslations(calendarEnglish());
});
afterEach(() => {
  jest.restoreAllMocks();
  resetLocalizeMock();
  setMockTranslations({});
  jest.useRealTimers();
});

const task = (id: string, startMinute: number): TaskData => ({
  ...PLAIN_TASK_PLAN,
  id,
  userId: 'u1',
  title: id,
  note: '',
  categoryId: null,
  plannedDay: TODAY,
  doneAt: null,
  sortOrder: 0,
  startMinute,
});
const rows: CalendarRows = {
  rules: [],
  blocks: [],
  tasks: [task('dentist', 600), task('gym', 1170)],
  entries: [
    {
      id: 'e1',
      userId: 'u1',
      taskId: 'dentist',
      title: 'dentist',
      categoryId: null,
      startAt: at('10:20'),
      endAt: at('11:00'),
    },
  ],
  expenses: [{id: 'p1', title: 'Taxi', amount: 5, date: `${TODAY}T09:50:00`}],
  refunds: [],
  diary: [],
};
const layout = async (compare: boolean) => {
  const picture = calendarDay(rows, TODAY, at('15:00'));
  const {result} = await renderHookInApp(() => {
    const {scale, least} = useTimeScale(TODAY, 72);
    return {layout: useDayLayout(picture, compare, scale, least), side: useSideLane(picture.payments, null, scale)};
  });
  const keys = (cards: ReadonlyArray<{about: {key: string}}> = []) => cards.map(card => card.about.key);
  const {plan, real} = result.current.layout;
  return {
    plan: plan && keys(plan.cards),
    real: keys(real.cards),
    beside: result.current.side?.lines.map(({kind}) => kind),
  };
};

it('one side has what was done and what is still planned', async () => {
  expect(await layout(false)).toEqual({plan: null, real: ['entry e1', 'task gym'], beside: ['money']});
});

it('side by side, the plan stands as it was made, and the money is beside both', async () => {
  expect(await layout(true)).toEqual({plan: ['task dentist', 'task gym'], real: ['entry e1'], beside: ['money']});
});
