/** A habit in words, in the app's own English with its plurals. */
import '../../../../../src/i18n';
import {useHabitWords} from '../../../../../src/features/habits/hooks/useHabitWords';
import type {HabitData} from '../../../../../src/domain/habits';
import {renderHookInApp} from '../../../../harness/render';

const words = async () => (await renderHookInApp(useHabitWords)).result.current;
const habit = (over: Partial<HabitData>) =>
  ({kind: 'yesNo', times: 1, perDays: 1, target: 1, targetKind: 'atLeast', unit: '', ...over}) as const;

it('says how often', async () => {
  const {rhythm} = await words();
  const said = (times: number, perDays: number) => rhythm(habit({times, perDays}));
  expect([said(1, 1), said(7, 7), said(1, 7), said(3, 7), said(4, 30), said(1, 3), said(5, 14)]).toEqual([
    'Every day',
    'Every day',
    '1 time a week',
    '3 times a week',
    '4 times a month',
    'Every 3 days',
    '5 times in 14 days',
  ]);
});

it('says how much, over how long, at least or at most', async () => {
  const {rhythm} = await words();
  const said = (perDays: number, over: Partial<HabitData> = {}) =>
    rhythm(habit({kind: 'number', target: 2.5, unit: 'km', perDays, ...over}));
  expect([said(1), said(7), said(30), said(10)]).toEqual([
    'At least 2.5 km a day',
    'At least 2.5 km a week',
    'At least 2.5 km a month',
    'At least 2.5 km in 10 days',
  ]);
  const most = {targetKind: 'atMost', unit: '', target: 1200} as const;
  expect([said(1, most), said(7, most), said(31, most), said(10, most)]).toEqual([
    'At most 1,200 a day',
    'At most 1,200 a week',
    'At most 1,200 a month',
    'At most 1,200 in 10 days',
  ]);
});

it('says how a day went', async () => {
  const {markWords} = await words();
  const pages = {kind: 'number', unit: 'pages'} as const;
  expect(markWords(pages, 'short', {state: 'done', value: 12})).toBe('12 pages');
  expect(markWords(pages, 'skipped', {state: 'skipped', value: 0})).toBe('Skipped');
  const plain = {kind: 'yesNo', unit: ''} as const;
  expect((['done', 'between', 'missed', 'none'] as const).map(mark => markWords(plain, mark, undefined))).toEqual([
    'Done',
    'Not needed that day',
    'Missed',
    'Nothing said',
  ]);
});
