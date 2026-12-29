/** When Today says that the records are only on this phone: seldom, and never once there is a backup (Spent). */
import {isBackupReminderDue, type BackupStanding} from '../../../src/domain/backupReminder';

const TODAY = '2026-11-06';
const noon = (day: string): number => new Date(`${day}T12:00:00`).getTime();
const due = (standing: Partial<BackupStanding>) =>
  isBackupReminderDue({on: false, lastFileAt: 0, notNowTimes: 0, notNowOn: null, ...standing}, TODAY);

it('is due for someone who never had a backup, and never with automatic backup on', () => {
  expect(due({})).toBe(true);
  expect(due({on: true})).toBe(false);
});

it.each([
  ['today', TODAY, false],
  ['29 days ago', '2026-10-08', false],
  ['30 days ago', '2026-10-07', true],
  ['on a day still to come, by a clock that was wrong', '2031-01-01', true],
])('a backup file made %s', (_when, day, expected) => {
  expect(due({lastFileAt: noon(day)})).toBe(expected);
});

it.each([
  ['today', TODAY, false],
  ['29 days ago', '2026-10-08', false],
  ['30 days ago', '2026-10-07', true],
])('"Not now" %s', (_when, day, expected) => {
  expect(due({notNowTimes: 1, notNowOn: day})).toBe(expected);
});

it('the third "Not now" is the last', () => {
  expect(due({notNowTimes: 2, notNowOn: '2026-01-01'})).toBe(true);
  expect(due({notNowTimes: 3, notNowOn: '2026-01-01'})).toBe(false);
});
