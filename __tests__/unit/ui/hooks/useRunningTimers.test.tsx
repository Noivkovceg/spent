/** The running timers for what stands outside every screen: each as it starts, changes and stops. */
import {act, waitFor} from '@testing-library/react-native';
import {useFollowRunningTimers, useRunningTimers} from '../../../../src/ui/hooks/useRunningTimers';
import {database} from '../../../../src/data/database/database';
import {startTimer, stopTimer, updateTimeEntry} from '../../../../src/data/services/timeService';
import {seedAccounts} from '../../../harness/accountsSeed';
import {renderHookInApp} from '../../../harness/render';

jest.mock('react-i18next', () => require('../../../harness/mocks/reactI18next'));

it('follows every one, the one started last first', async () => {
  const {userId} = await seedAccounts();
  const {result} = await renderHookInApp(() => useFollowRunningTimers());
  const names = () => result.current.map(({title}) => title);
  expect(names()).toEqual([]);
  let work = '';
  await act(async () => {
    work = await startTimer(userId, {title: 'Work'}, {startAt: Date.now() - 60_000});
  });
  await waitFor(() => expect(names()).toEqual(['Work']));
  await act(() => startTimer(userId, {title: 'Call'}));
  await waitFor(() => expect(names()).toEqual(['Call', 'Work']));
  await act(() => updateTimeEntry(work, {title: 'Report'}));
  await waitFor(() => expect(names()).toEqual(['Call', 'Report']));
  await act(() => stopTimer(userId, Date.now(), work));
  await waitFor(() => expect(names()).toEqual(['Call']));
  await act(() => stopTimer(userId));
  await waitFor(() => expect(names()).toEqual([]));
});

it('follows nobody before there is a user, and none where nobody said so', async () => {
  await database.write(() => database.unsafeResetDatabase());
  const {result} = await renderHookInApp(() => useRunningTimers());
  expect(result.current).toEqual([]);
});
