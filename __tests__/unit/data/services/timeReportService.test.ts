/** The rows a time report is worked out from: both stretches it compares, and what was paid in them. */
import {database} from '../../../../src/data/database/database';
import {createCategory} from '../../../../src/data/services/categoryService';
import {createExpense} from '../../../../src/data/services/expenseService';
import {getTimeReportRows} from '../../../../src/data/services/timeReportService';
import {createTimeEntry} from '../../../../src/data/services/timeService';
import {daySpan, HOUR_MS} from '../../../../src/domain/time';

beforeEach(async () => {
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
});

it('reads the entries of the period and the one before it, and what was paid during them', async () => {
  const food = await createCategory('Food', 'u1', null, null, 'expense');
  const add = (title: string, day: Parameters<typeof daySpan>[0]) => {
    const startAt = daySpan(day).start + 9 * HOUR_MS;
    return createTimeEntry('u1', {title, startAt, endAt: startAt + HOUR_MS}, daySpan('2026-10-31').start);
  };
  await add('Too old', '2026-10-01');
  await add('Before', '2026-10-05');
  const lunch = await add('Lunch', '2026-10-06');
  await add('After', '2026-10-07');
  await createExpense('u1', 'Soup', 40, '', food, '2026-10-06T09:10:00', {timeEntryId: lunch});
  await createExpense('u1', 'Bread', 5, '', food, '2026-10-06T15:00:00', {timeEntryId: null});

  const {entries, paid} = await getTimeReportRows('u1', daySpan('2026-10-05'), daySpan('2026-10-06'));
  expect(entries.map(entry => entry.title)).toEqual(['Before', 'Lunch']);
  expect(paid.map(({title, entryId}) => [title, entryId])).toEqual([['Soup', lunch]]);
});
