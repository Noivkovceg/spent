/**
 * Test-only: two invented months for the monthly review (Spent, stage 4). In October a taxi now and
 * then and a few hours of study; in November the taxi most mornings on the way to work, coffee, more
 * study, and two habits, one kept better than the other. Real LokiJS database, on top of seedAccounts.
 */
import {store} from '../../src/store/store';
import {fetchCategories} from '../../src/store/slices/categoryDataSlice';
import {createBlockRule} from '../../src/data/services/blockService';
import {createHabit, setHabitEntry} from '../../src/data/services/habitService';
import {createTimeEntry} from '../../src/data/services/timeService';
import {daysOf, periodFor} from '../../src/domain/period';
import {WORK_DAYS, fallsOn} from '../../src/domain/weekdays';
import type {AccountsSeed} from './accountsSeed';
import * as services from './services';

export interface ReviewSeed {
  transport: string;
  learning: string;
  read: string;
  stretch: string;
}

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
/** After both months, so nothing in them is "in the future". */
const LATER = at('2026-12-02', '09:00');

export const seedReviewMonths = async ({userId, snacks}: AccountsSeed): Promise<ReviewSeed> => {
  const transport = await services.createCategory('Transport', userId, 'car', '#2266aa', 'expense');
  const learning = await services.createCategory('Learning', userId, 'book', '#227744', 'expense');
  await store.dispatch(fetchCategories());
  await createBlockRule(
    userId,
    {title: 'Work', categoryId: null, color: '#112233', days: WORK_DAYS, startMinute: 510, endMinute: 1020},
    '2026-10-01',
  );
  const read = await createHabit(userId, {title: 'Read', color: '#112233', takesMinutes: 20});
  const stretch = await createHabit(userId, {title: 'Stretch', color: '#332211'});

  for (const [month, taxiDays, studyMinutes] of [
    ['2026-10', 6, 60],
    ['2026-11', 14, 100],
  ] as const) {
    const days = daysOf(periodFor(month));
    const workDays = days.filter(day => fallsOn(WORK_DAYS, day));
    for (const day of workDays.slice(0, taxiDays)) {
      await services.createExpense(userId, 'Taxi', 7, '', transport, `${day}T08:40:00`);
    }
    for (const day of days.filter((_, i) => i % 5 === 0)) {
      await services.createExpense(userId, 'Groceries', 40, '', snacks, `${day}T18:20:00`);
    }
    for (const day of workDays.slice(0, 14)) {
      const start = at(day, '19:00');
      await createTimeEntry(
        userId,
        {title: 'Study', categoryId: learning, startAt: start, endAt: start + studyMinutes * 60_000},
        LATER,
      );
    }
    for (const [i, day] of days.entries()) {
      await setHabitEntry(read, day, {state: i % 10 === 9 ? 'missed' : 'done', value: 0});
      await setHabitEntry(stretch, day, {state: i % 3 === 0 ? 'done' : 'missed', value: 0});
    }
  }
  return {transport, learning, read, stretch};
};
