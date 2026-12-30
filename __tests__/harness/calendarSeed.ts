/**
 * Test-only: an ordinary Friday, 6 November 2026, for the calendar's suites: a usual week (sleep, the way
 * to work, work with a lunch in it), what was timed, planned and paid. All written through the services.
 */
import en from '../../src/i18n/locales/en.json';
import {createBlockRule} from '../../src/data/services/blockService';
import {createExpense} from '../../src/data/services/expenseService';
import {createTask} from '../../src/data/services/taskService';
import {createTimeEntry} from '../../src/data/services/timeService';
import type {IsoDay} from '../../src/domain/types';
import {EVERY_DAY, WORK_DAYS} from '../../src/domain/weekdays';
import {seedAccounts} from './accountsSeed';

export const TODAY = '2026-11-06' as const;
export const at = (clock: string, day: IsoDay = TODAY): number => new Date(`${day}T${clock}:00`).getTime();

/** The app's own English for `t`; the mock has no plurals, so the form for many stands for both. */
export const calendarEnglish = (): Record<string, string> => {
  const words: Record<string, string> = {};
  for (const space of [
    'schedule',
    'time',
    'timeReport',
    'tasks',
    'home',
    'common',
    'diary',
    'search',
    'screenTime',
  ] as const) {
    for (const [key, text] of Object.entries(en[space])) {
      words[`${space}.${key.replace(/_other$/, '')}`] = String(text);
    }
  }
  return words;
};

const HOUR = 60;

/** The usual week, from the first of October on; gives back each block's id. */
export const seedWeek = async (userId: string) => {
  const add = (title: string, color: string, days: number, startMinute: number, endMinute: number) =>
    createBlockRule(userId, {title, categoryId: null, color, days, startMinute, endMinute}, '2026-10-01');
  return {
    sleep: await add('Sleep', '#9575B8', EVERY_DAY, 23 * HOUR, 7 * HOUR),
    commute: await add('Commute', '#A67C20', WORK_DAYS, 8 * HOUR, 9 * HOUR),
    work: await add('Work', '#4588BB', WORK_DAYS, 9 * HOUR, 18 * HOUR),
    lunch: await add('Lunch', '#BF6B30', WORK_DAYS, 13 * HOUR, 14 * HOUR),
  };
};

export const seedCalendar = async () => {
  const {userId, snacks} = await seedAccounts();
  const rules = await seedWeek(userId);
  const did = (title: string, from: string, to: string, day: IsoDay = TODAY) =>
    createTimeEntry(userId, {title, startAt: at(from, day), endAt: at(to, day)});
  const pay = (title: string, amount: number, date: string) => createExpense(userId, title, amount, '', snacks, date);
  return {userId, snacks, rules, did, pay, plan: createTask};
};
