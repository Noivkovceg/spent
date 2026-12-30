/** What stands out in one part of life over the time a page of Stats shows. Real LokiJS database. */
import {waitFor} from '@testing-library/react-native';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import type {Period} from '../../../../../src/domain/period';
import {useInShort} from '../../../../../src/features/review/hooks/useInShort';
import * as services from '../../../../harness/services';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

let seed: AccountsSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: new Date('2026-11-06T12:00:00'), advanceTimers: true});
  seed = await seedAccounts();
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const NOVEMBER: Period = {start: '2026-11-01', next: '2026-12-01'};

it('sets a month under way beside as many days of the one before, and keeps to its own part', async () => {
  for (const day of ['01', '02', '03', '04', '05']) {
    await services.createExpense(seed.userId, 'Taxi', 500, '', seed.snacks, `2026-11-${day}T09:00:00`);
    await services.createExpense(seed.userId, 'Taxi', 100, '', seed.snacks, `2026-10-${day}T09:00:00`);
    await createTimeEntry(seed.userId, {
      title: 'Study',
      startAt: new Date(`2026-11-${day}T10:00:00`).getTime(),
      endAt: new Date(`2026-11-${day}T15:00:00`).getTime(),
    });
  }
  const {result} = await renderHookInApp(() => useInShort({area: 'money', period: NOVEMBER, yearMonth: '2026-11'}));
  await waitFor(() => expect(result.current.findings.length).toBeGreaterThan(0));
  expect(result.current.findings.length).toBeLessThanOrEqual(3);
  expect(result.current.findings.every(({kind}) => kind !== 'activity' && kind !== 'longest')).toBe(true);
  expect(result.current).toMatchObject({
    month: {start: '2026-11-01', next: '2026-11-07'},
    before: {start: '2026-10-01', next: '2026-10-07'},
    length: 'month',
    back: 0,
  });
});

it('a week over is set beside the whole one before, and one to come says nothing', async () => {
  const over = await renderHookInApp(() =>
    useInShort({area: 'time', period: {start: '2026-10-25', next: '2026-11-01'}}),
  );
  expect(over.result.current).toMatchObject({
    before: {start: '2026-10-18', next: '2026-10-25'},
    length: 'week',
    back: 1,
  });
  const ahead = await renderHookInApp(() =>
    useInShort({area: 'time', period: {start: '2026-11-08', next: '2026-11-15'}}),
  );
  expect(ahead.result.current.findings).toEqual([]);
});
