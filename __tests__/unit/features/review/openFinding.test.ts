/** Where a finding leads: the page that shows what it was made of. */
import type {Finding} from '../../../../src/domain/monthFindings';
import {findingOpener} from '../../../../src/features/review/openFinding';
import {navigate} from '../../../../src/platform/navigationUtils';

jest.mock('../../../../src/platform/navigationUtils', () => ({navigate: jest.fn()}));

const month = {yearMonth: '2026-11', length: 'month', back: 1} as const;
const week = {length: 'week', back: 0} as const;
// Only what the opener reads of a finding.
const finding = (kind: string, more: object = {}): Finding => ({kind, ...more}) as Finding;

it.each([
  ['title', {title: 'Taxi'}, 'MoneyDetailScreen', {of: 'thing', key: 'Taxi', yearMonth: '2026-11'}],
  ['often', {title: 'Taxi'}, 'MoneyDetailScreen', {of: 'thing', key: 'Taxi', yearMonth: '2026-11'}],
  ['category', {categoryId: 'c1'}, 'MoneyDetailScreen', {of: 'category', key: 'c1', yearMonth: '2026-11'}],
  [
    'activity',
    {title: 'Study'},
    'TimeDetailScreen',
    {of: 'activity', key: 'study', title: 'Study', length: 'month', back: 1},
  ],
  ['timeCategory', {categoryId: 'c1'}, 'TimeDetailScreen', {of: 'category', key: 'c1', length: 'month', back: 1}],
  ['habit', {habitId: 'h1'}, 'HabitScreen', {habitId: 'h1'}],
])('%s', (kind, more, name, params) => {
  findingOpener(finding(kind, more), month)?.();
  expect(navigate).toHaveBeenLastCalledWith(name, params);
});

it('a week has no page about money, and some findings have no page at all', () => {
  expect(findingOpener(finding('title', {title: 'Taxi'}), week)).toBeUndefined();
  expect(findingOpener(finding('category', {categoryId: 'c1'}), week)).toBeUndefined();
  expect(findingOpener(finding('activity', {title: 'Study'}), week)).toBeDefined();
  expect(findingOpener(finding('something else'), month)).toBeUndefined();
});
