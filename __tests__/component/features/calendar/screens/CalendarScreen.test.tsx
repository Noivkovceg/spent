/**
 * The Calendar tab (Spent, stage 2) with an ordinary Friday in it: what a tap opens, what an empty place
 * offers, the plan beside the day, an idea for free time, and the ways to other days, weeks and months.
 * Real LokiJS database, the app's own English, 14:25 on 6 Nov 2026. Where things are drawn is
 * domain/dayLayout's own tests.
 */
import React from 'react';
import {act, fireEvent, screen, waitFor, within} from '@testing-library/react-native';
import {SheetManager} from 'react-native-actions-sheet';
import {State} from 'react-native-gesture-handler';
import {fireGestureHandler, getByGestureTestId} from 'react-native-gesture-handler/jest-utils';
import {DateTimePickerAndroid} from '@react-native-community/datetimepicker';
import {CalendarScreen} from '../../../../../src/features/calendar/screens/CalendarScreen';
import {createDiaryEntry} from '../../../../../src/data/services/diaryService';
import {createHabit} from '../../../../../src/data/services/habitService';
import * as phone from '../../../../../src/data/screenTime';
import {saveScreenDays} from '../../../../../src/data/services/screenTimeService';
import {createTask, getTaskById, getTasksPlanned} from '../../../../../src/data/services/taskService';
import {startTimer} from '../../../../../src/data/services/timeService';
import {getRunningEntry} from '../../../../harness/runningEntry';
import {topOf} from '../../../../../src/domain/dayLayout';
import {daySpan} from '../../../../../src/domain/time';
import type {IsoDay} from '../../../../../src/domain/types';
import {appUseShownPreference} from '../../../../../src/platform/appUsePreference';
import {dayZoomPreference, weekZoomPreference} from '../../../../../src/platform/calendarZoomPreference';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {TODAY, at, calendarEnglish, seedCalendar} from '../../../../harness/calendarSeed';
import {renderInApp} from '../../../../harness/render';

let mockParams: {day?: string} | undefined;
const mockWindow = {width: 360, height: 780, scale: 2, fontScale: 1};
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => mockWindow,
}));
jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
  useRoute: () => ({params: mockParams}),
}));

// The first render loads every module the screen draws with, which alone can take seconds on a busy machine.
jest.setTimeout(30_000);

type Seed = Awaited<ReturnType<typeof seedCalendar>>;
type Choices = Array<{name: string; label: string; onPress: () => void}>;

let seed: Seed;
let sheet: jest.SpiedFunction<typeof SheetManager.show>;
beforeEach(async () => {
  jest.useFakeTimers({now: at('14:25'), advanceTimers: true});
  setMockUses24HourClock(true);
  setMockTranslations(calendarEnglish());
  jest.mocked(navigate).mockClear();
  sheet = jest.spyOn(SheetManager, 'show').mockResolvedValue(undefined);
  mockParams = undefined;
  seed = await seedCalendar();
});
afterEach(() => {
  jest.restoreAllMocks();
  resetLocalizeMock();
  setMockTranslations({});
  jest.useRealTimers();
});

const show = async () => {
  await renderInApp(<CalendarScreen />);
  await screen.findByTestId('day-timeline');
};
const title = () => screen.getByTestId('calendar-title').props['accessibilityLabel'] as string;
/** What the sheet opened last offers. */
const offered = (): {title: string; choices: Choices} => {
  const payload = sheet.mock.calls.at(-1)?.[1]?.payload as {title: string; extraActions: Choices};
  return {title: payload.title, choices: payload.extraActions};
};
const choose = async (name: string) =>
  act(async () =>
    offered()
      .choices.find(choice => choice.name === name)
      ?.onPress(),
  );
/** A tap on the line itself, at a time of day. */
const tapAt = (clock: string, locationX = 200, day: IsoDay = TODAY) =>
  fireEvent.press(screen.getByTestId('timeline-empty'), {
    nativeEvent: {locationX, locationY: topOf(at(clock, day), {window: daySpan(day), hour: 80}) + 1},
  });

describe('a day', () => {
  it('has the blocks behind and what was done, planned and paid on them; each opens what it is', async () => {
    const report = await seed.did('Report', '09:20', '12:10');
    const gym = await createTask(seed.userId, {title: 'Gym', plannedDay: TODAY, startMinute: 1170, minutes: 75});
    const taxi = await seed.pay('Taxi', 220, `${TODAY}T08:20:00`);
    await show();
    await fireEvent.press(await screen.findByLabelText('Report, 09:20 – 12:10, 2 h 50 min'));
    expect(navigate).toHaveBeenLastCalledWith('TimeEntryScreen', {entryId: report});
    await fireEvent.press(screen.getByLabelText('Planned: Gym, 19:30 – 20:45, 1 h 15 min'));
    expect(navigate).toHaveBeenLastCalledWith('TaskScreen', {taskId: gym});
    await fireEvent.press(screen.getByTestId(`money-${taxi}`));
    expect(navigate).toHaveBeenLastCalledWith('UpdateTransactionScreen', {expenseId: taxi});
    // Lunch cuts work in two: either piece opens the block of that day.
    expect(screen.getByLabelText('Time block Work, 09:00 to 13:00, 4 h')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Time block Work, 14:00 to 18:00, 4 h'));
    expect(navigate).toHaveBeenLastCalledWith('BlockScreen', {
      day: TODAY,
      blockId: undefined,
      ruleId: seed.rules.work,
    });
    expect(screen.getByTestId('span-summary').props['accessibilityLabel']).toBe(
      'Friday, November 6, 2 h 50 min timed, ₹220 spent',
    );
  });

  it('now is marked in the hours by its time alone, on today only', async () => {
    setMockUses24HourClock(false);
    await show();
    // "PM" is in the hours beside it, and does not fit the mark.
    expect(within(screen.getByTestId('now-time')).getByText('2:25')).toBeTruthy();
    expect(screen.getByTestId('now-line')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', {name: 'Previous day'}));
    await waitFor(() => expect(screen.queryByTestId('now-time')).toBeNull());
    expect(screen.queryByTestId('now-line')).toBeNull();
  });

  it('payments close together are one mark, which lists them', async () => {
    const taxi = await seed.pay('Taxi', 220, `${TODAY}T08:20:00`);
    await seed.pay('Coffee', 80, `${TODAY}T08:22:00`);
    await show();
    await fireEvent.press(await screen.findByLabelText('2 payments around 08:20, ₹300 together'));
    expect(offered().title).toBe('Spent around this time');
    expect(offered().choices.map(choice => choice.label)).toEqual(['Taxi · ₹220', 'Coffee · ₹80']);
    await choose(taxi);
    expect(navigate).toHaveBeenLastCalledWith('UpdateTransactionScreen', {expenseId: taxi});
  });

  it('tasks of no time stand above the hours, and ticking one off can be undone', async () => {
    const id = await createTask(seed.userId, {title: 'Buy a present', plannedDay: TODAY});
    await seed.pay('Lunch', 300, TODAY);
    await show();
    await fireEvent.press(await screen.findByRole('checkbox', {name: 'Mark Buy a present as done'}));
    expect(await screen.findByText('Done: Buy a present')).toBeTruthy();
    expect((await getTaskById(id))?.doneAt).not.toBeNull();
    await fireEvent.press(screen.getByRole('button', {name: 'Undo'}));
    expect(await screen.findByRole('checkbox', {name: 'Mark Buy a present as done', checked: false})).toBeTruthy();
    expect((await getTaskById(id))?.doneAt).toBeNull();
    await fireEvent.press(screen.getByRole('button', {name: 'Buy a present'}));
    expect(navigate).toHaveBeenLastCalledWith('TaskScreen', {taskId: id});
    await fireEvent.press(screen.getByTestId('timeless-money'));
    expect(navigate).toHaveBeenLastCalledWith('EverydayTransactionScreen', {isDate: TODAY});
  });

  it('what was written about the day stands with it, opens, and its month has a pen beside the day', async () => {
    const id = await createDiaryEntry(seed.userId, {day: TODAY, minute: 570, body: 'First snow\nand no gloves'});
    await show();
    const chip = await screen.findByRole('button', {name: 'Diary: First snow'});
    expect(within(chip).getByText('09:30')).toBeTruthy();
    await fireEvent.press(chip);
    expect(navigate).toHaveBeenLastCalledWith('DiaryEntryScreen', {entryId: id});
    await fireEvent.press(screen.getByRole('button', {name: 'Search'}));
    expect(navigate).toHaveBeenLastCalledWith('SearchScreen');
    await fireEvent.press(screen.getByText('Month'));
    expect(await screen.findByLabelText(/^Friday, November 6.*1 diary entr/)).toBeTruthy();
  });

  it('two timers at once are both there', async () => {
    await startTimer(seed.userId, {title: 'Film'}, {startAt: at('14:00')});
    await startTimer(seed.userId, {title: 'Ironing'}, {startAt: at('14:10')});
    await show();
    expect(await screen.findByLabelText(/^Film, /)).toBeTruthy();
    expect(screen.getByLabelText(/^Ironing, /)).toBeTruthy();
  });
});

describe('adding', () => {
  it('an empty place of the past offers what was done there, up to the next thing', async () => {
    await seed.did('Call', '10:30', '11:00');
    await show();
    await screen.findByLabelText(/^Call, /);
    await tapAt('10:05');
    expect(offered()).toMatchObject({title: '10:00', choices: [{name: 'did'}, {name: 'block'}, {name: 'diary'}]});
    await choose('did');
    expect(navigate).toHaveBeenLastCalledWith('TimeEntryScreen', {
      day: TODAY,
      startAt: at('10:00'),
      endAt: at('10:30'),
    });
    await choose('block');
    expect(navigate).toHaveBeenLastCalledWith('BlockScreen', {day: TODAY, startMinute: 600});
  });

  it('an empty place still to come offers a task at that time, and right now both', async () => {
    await show();
    await tapAt('16:20');
    expect(offered().choices.map(choice => choice.name)).toEqual(['plan', 'block', 'diary']);
    await choose('plan');
    expect(navigate).toHaveBeenLastCalledWith('TaskScreen', {plannedDay: TODAY, startMinute: 975});
    await tapAt('14:20');
    expect(offered().choices.map(choice => choice.name)).toEqual(['did', 'plan', 'block', 'diary']);
    await choose('did');
    // Never past now.
    expect(navigate).toHaveBeenLastCalledWith('TimeEntryScreen', {
      day: TODAY,
      startAt: at('14:15'),
      endAt: expect.closeTo(at('14:25'), -4), // the clock goes on while the test runs
    });
  });

  it('a tap just beside a very short card means the card', async () => {
    const id = await seed.did('Tea', '10:30', '10:34');
    await show();
    await screen.findByLabelText(/^Tea, /);
    await tapAt('10:29');
    expect(navigate).toHaveBeenLastCalledWith('TimeEntryScreen', {entryId: id});
    expect(sheet).not.toHaveBeenCalled();
  });

  it('the page’s own button adds to the day at no time in particular', async () => {
    await show();
    // The line under the cards has the same name for a tap; a screen reader is given only this one.
    const [button] = screen
      .getAllByRole('button', {name: 'Add to this day'})
      .filter(one => one.props['importantForAccessibility'] !== 'no');
    if (!button) {
      throw new Error('no add button');
    }
    await fireEvent.press(button);
    expect(offered()).toMatchObject({
      title: 'Fri, Nov 6',
      choices: [{name: 'did'}, {name: 'plan'}, {name: 'block'}, {name: 'diary'}],
    });
    await choose('did');
    expect(navigate).toHaveBeenLastCalledWith('TimeEntryScreen', {day: TODAY});
  });
});

describe('the plan beside the day', () => {
  it('shows both, and a tap on either side offers what belongs there', async () => {
    const task = await createTask(seed.userId, {title: 'Dentist', plannedDay: TODAY, startMinute: 600, minutes: 60});
    await seed.did('Dentist', '10:20', '11:30');
    await show();
    await fireEvent.press(await screen.findByRole('switch', {name: 'Compare with plan'}));
    expect(screen.getAllByText('Plan')).toHaveLength(2);
    expect(screen.getByText('What happened')).toBeTruthy();
    expect(screen.getByTestId(`card-task ${task}`)).toBeTruthy();
    expect(screen.getByLabelText('Dentist, 10:20 – 11:30, 1 h 10 min')).toBeTruthy();
    await tapAt('07:30', 80);
    expect(offered().choices.map(choice => choice.name)).toEqual(['plan', 'block', 'diary']);
    const compare = screen.getByRole('switch', {name: 'Compare with plan', checked: true});
    await fireEvent.press(compare);
    expect(screen.queryByText('What happened')).toBeNull();
  });
});

describe('an idea for free time', () => {
  beforeEach(() => jest.setSystemTime(at('19:35')));

  it('a habit still open can be started right away', async () => {
    await createHabit(seed.userId, {title: 'Read', color: '#4588BB', takesMinutes: 30});
    await show();
    expect(await screen.findByText('Read, 30 min?')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('take-idea'));
    // Something to do now: nothing more is suggested.
    await waitFor(() => expect(screen.queryByTestId('free-time-idea')).toBeNull());
    expect(await getRunningEntry(seed.userId)).toMatchObject({title: 'Read'});
  });

  it('for later it is planned, and Undo takes that back; put away, it stays away', async () => {
    const task = await createTask(seed.userId, {title: 'Sort photos', minutes: 40});
    await createTask(seed.userId, {title: 'Gym', plannedDay: TODAY, startMinute: 1170, minutes: 75});
    await show();
    expect(await screen.findByText('Sort photos, 40 min?')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', {name: 'Plan it'}));
    expect(await screen.findByText('Planned: Sort photos at 20:45')).toBeTruthy();
    expect(await getTaskById(task)).toMatchObject({plannedDay: TODAY, startMinute: 1245, minutes: 40});
    await fireEvent.press(screen.getByRole('button', {name: 'Undo'}));
    expect(await screen.findByText('Sort photos, 40 min?')).toBeTruthy();
    expect(await getTaskById(task)).toMatchObject({plannedDay: null, startMinute: null});
    await fireEvent.press(screen.getByRole('button', {name: 'No ideas for this day'}));
    expect(screen.queryByTestId('free-time-idea')).toBeNull();
  });

  it('a habit planned for later is a task for once', async () => {
    await createHabit(seed.userId, {title: 'Read', color: '#4588BB', takesMinutes: 30});
    await createTask(seed.userId, {title: 'Gym', plannedDay: TODAY, startMinute: 1170, minutes: 75});
    await show();
    await fireEvent.press(await screen.findByRole('button', {name: 'Plan it'}));
    await screen.findByText('Planned: Read at 20:45');
    const planned = async () => (await getTasksPlanned(seed.userId, TODAY, TODAY)).map(task => task.title).sort();
    expect(await planned()).toEqual(['Gym', 'Read']);
    await fireEvent.press(screen.getByRole('button', {name: 'Undo'}));
    expect(await screen.findByText('Read, 30 min?')).toBeTruthy();
    expect(await planned()).toEqual(['Gym']);
  });
});

describe('other days', () => {
  it('a step, a picked date, a day another page asked for, and back to today', async () => {
    await seed.did('Dinner out', '19:00', '21:00', '2026-11-05');
    await show();
    expect(title()).toBe('Today');
    await fireEvent.press(screen.getByRole('button', {name: 'Previous day'}));
    expect(title()).toBe('Yesterday');
    expect(await screen.findByLabelText(/^Dinner out, /)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('go-now'));
    expect(title()).toBe('Today');
    expect(screen.queryByTestId('go-now')).toBeNull();
    await fireEvent.press(screen.getByRole('button', {name: 'Next day'}));
    expect(title()).toBe('Tomorrow');
    // Nothing has happened yet to compare the plan with.
    expect(screen.queryByTestId('compare')).toBeNull();

    jest.spyOn(DateTimePickerAndroid, 'open').mockImplementation(({onChange}) => {
      onChange?.({type: 'set', nativeEvent: {timestamp: 0, utcOffset: 0}}, new Date(at('12:00', '2026-10-05')));
    });
    await fireEvent.press(screen.getByTestId('calendar-title'));
    expect(title()).toBe('Oct 5');
  });

  it('opens on the day it was asked for', async () => {
    mockParams = {day: '2026-11-03'};
    await show();
    expect(title()).toBe('Nov 3');
  });
});

describe('a week and a month', () => {
  beforeEach(async () => {
    await seed.did('Report', '09:20', '12:10', '2026-11-04');
    await seed.pay('Taxi', 220, '2026-11-04T08:20:00');
    await createTask(seed.userId, {title: 'Dentist', plannedDay: '2026-11-04', startMinute: 600});
  });
  const WEDNESDAY = 'Wednesday, November 4, 2 h 50 min timed, ₹220 spent, 1 tasks to do';

  it('a week stands side by side, says each day in words, and opens the one tapped', async () => {
    await show();
    await fireEvent.press(screen.getByText('Week'));
    expect(title()).toBe('This week');
    // What a day cost stands under its date, and a day that cost nothing says nothing.
    expect((await screen.findByTestId('spent-2026-11-04')).props['children']).toBe('220');
    expect(screen.getByTestId('spent-2026-11-05').props['children']).toBe('');
    await fireEvent.press(await screen.findByRole('button', {name: WEDNESDAY}));
    expect(title()).toBe('Nov 4');
    expect(screen.getByTestId('day-timeline')).toBeTruthy();
    await fireEvent.press(screen.getByText('Week'));
    await fireEvent.press(screen.getByRole('button', {name: 'Previous week'}));
    expect(title()).toBe('Last week');
    await fireEvent.press(screen.getByRole('button', {name: 'Previous week'}));
    expect(title()).toBe('Oct 18 – Oct 24');
    await fireEvent.press(screen.getByTestId('go-now'));
    await fireEvent.press(screen.getByRole('button', {name: 'Next week'}));
    expect(title()).toBe('Next week');
  });

  it('a month is small days with the blocks added up under them', async () => {
    await show();
    await fireEvent.press(screen.getByText('Month'));
    expect(title()).toBe('November');
    expect(await screen.findByTestId('block-total-work')).toBeTruthy();
    expect(screen.getByTestId('due-2026-11-04')).toBeTruthy();
    expect(screen.getByTestId('spent-2026-11-04').props['children']).toBe('220');
    expect(screen.queryByTestId('due-2026-11-05')).toBeNull();
    await fireEvent.press(screen.getByRole('button', {name: 'Next month'}));
    expect(title()).toBe('December');
    await fireEvent.press(screen.getByRole('button', {name: 'Previous month'}));
    await fireEvent.press(await screen.findByRole('button', {name: WEDNESDAY}));
    expect(title()).toBe('Nov 4');
  });

  it('the usual week is one tap away', async () => {
    await show();
    await fireEvent.press(screen.getByRole('button', {name: 'Your usual week'}));
    expect(navigate).toHaveBeenLastCalledWith('WeekPlanScreen');
  });
});

describe('two fingers', () => {
  const forget = () => [dayZoomPreference, weekZoomPreference].forEach(one => one.set(100));
  afterEach(forget);
  const spread = (scale: number) =>
    act(async () => {
      fireGestureHandler(getByGestureTestId('hour-zoom'), [
        {state: State.BEGAN, scale: 1, focalY: 200},
        {state: State.ACTIVE, scale: 1, focalY: 200},
        {scale, focalY: 200},
        // One finger is lifted: what is left is no middle.
        {scale, focalY: 420},
        {state: State.END, scale, focalY: 420},
      ]);
      jest.advanceTimersByTime(50);
    });

  it('draw the day’s hours out, down to the quarters, and it stays so', async () => {
    await show();
    expect(screen.queryAllByText(':15', {includeHiddenElements: true})).toHaveLength(0);
    await spread(3.2);
    expect(screen.queryAllByText(':15', {includeHiddenElements: true}).length).toBeGreaterThan(20);
    expect(dayZoomPreference.get()).toBe(320);
    await spread(0.01);
    expect(dayZoomPreference.get()).toBe(45);
  });

  it('put the names on a week’s cards', async () => {
    await show();
    await fireEvent.press(screen.getByText('Week'));
    await screen.findByTestId('week-view');
    const names = () => screen.queryAllByText(/./, {includeHiddenElements: true}).length;
    const before = names();
    await spread(4);
    expect(weekZoomPreference.get()).toBe(400);
    expect(names()).toBeGreaterThan(before);
  });
});

describe('the apps in use', () => {
  const chat = {app: 'com.example.chat', name: 'Chat'};
  const video = {app: 'com.example.video', name: 'Video'};
  const spanFrom = (from: string, to: string) => ({start: at(from), end: at(to)});
  const MINUTE = 60_000;
  const seedPhone = (known = true) =>
    saveScreenDays(seed.userId, [
      {
        day: TODAY,
        ms: 50 * MINUTE,
        unlocks: 12,
        spans: [spanFrom('08:00', '08:30'), spanFrom('12:00', '12:20')],
        apps: [
          {
            ...chat,
            ms: 30 * MINUTE,
            opens: 2,
            ...(known ? {spans: [spanFrom('08:00', '08:10'), spanFrom('12:00', '12:20')]} : {}),
          },
          {...video, ms: 20 * MINUTE, opens: 1, ...(known ? {spans: [spanFrom('08:10', '08:30')]} : {})},
        ],
      },
    ]);
  let allowed: jest.SpyInstance;
  beforeEach(() => {
    jest.spyOn(phone, 'hasScreenTime').mockReturnValue(true);
    jest.spyOn(phone, 'readPhoneUse').mockResolvedValue({first: 0, stretches: [], unlocks: []});
    allowed = jest.spyOn(phone, 'screenTimeAllowed').mockResolvedValue(true);
    appUseShownPreference.set(true);
  });
  afterEach(() => appUseShownPreference.set(true));
  const toggle = (checked: boolean) => screen.findByRole('switch', {name: 'Show the apps in use', checked});

  it('stand at the day’s side; a tap says which and for how long, and one press puts them away', async () => {
    await seedPhone();
    await show();
    await fireEvent.press(await screen.findByLabelText('From 08:00 on the phone for 30 min: Video, Chat'));
    expect(offered().title).toBe('On the phone, 08:00 – 08:30');
    expect(offered().choices.map(({label}) => label)).toEqual(['Video · 20 min', 'Chat · 10 min']);
    await choose(chat.app);
    expect(navigate).toHaveBeenLastCalledWith('AppUseScreen', chat);
    expect(screen.getByTestId('span-summary').props['accessibilityLabel']).toMatch(/, 50 min on the phone$/);

    await fireEvent.press(await toggle(true));
    await waitFor(() => expect(screen.queryByLabelText(/on the phone/)).toBeNull());
    expect(appUseShownPreference.get()).toBe(false);
    await fireEvent.press(await toggle(false));
    expect(await screen.findByLabelText(/^From 12:00 on the phone for 20 min/)).toBeTruthy();
  });

  it('of a day kept without them say only how long, and lead to Stats', async () => {
    await seedPhone(false);
    await show();
    await fireEvent.press(await screen.findByLabelText('From 08:00 on the phone for 30 min: Screen time'));
    await choose('stats');
    expect(navigate).toHaveBeenLastCalledWith('TabStack', {screen: 'ReportsScreen', params: {view: 'phone'}});
  });

  it('are in the week and the month too', async () => {
    await seedPhone();
    await show();
    await fireEvent.press(screen.getByText('Week'));
    await waitFor(() =>
      expect(screen.getByTestId('span-summary').props['accessibilityLabel']).toMatch(/50 min on the phone$/),
    );
    await fireEvent.press(screen.getByText('Month'));
    expect(await screen.findByTestId(`phone-${TODAY}`)).toBeTruthy();
    await fireEvent.press(await toggle(true));
    await waitFor(() => expect(screen.queryByTestId(`phone-${TODAY}`)).toBeNull());
  });

  it('until the phone may be asked, the button leads to where that is allowed', async () => {
    allowed.mockResolvedValue(false);
    await show();
    await fireEvent.press(await toggle(false));
    expect(navigate).toHaveBeenLastCalledWith('TabStack', {screen: 'ReportsScreen', params: {view: 'phone'}});
  });
});
