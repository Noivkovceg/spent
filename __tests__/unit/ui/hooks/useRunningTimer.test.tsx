/** The running timer for what stands outside every screen: the newest one, as it starts, changes and stops. */
import {act, waitFor} from '@testing-library/react-native';
import {useFollowRunningTimer, useRunningTimer} from '../../../../src/ui/hooks/useRunningTimer';
import {startTimer, stopTimer} from '../../../../src/data/services/timeService';
import {seedAccounts} from '../../../harness/accountsSeed';
import {renderHookInApp} from '../../../harness/render';

jest.mock('react-i18next', () => require('../../../harness/mocks/reactI18next'));

it('follows the one on top, then the one beneath, then none', async () => {
  const {userId} = await seedAccounts();
  const {result} = await renderHookInApp(() => useFollowRunningTimer());
  await act(async () => {
    await startTimer(userId, {title: 'Work'}, {startAt: Date.now() - 60_000});
  });
  await waitFor(() => expect(result.current?.title).toBe('Work'));
  await act(async () => {
    await startTimer(userId, {title: 'Call'}, {meanwhile: true});
  });
  await waitFor(() => expect(result.current?.title).toBe('Call'));
  await act(async () => {
    await stopTimer(userId, Date.now());
  });
  await waitFor(() => expect(result.current?.title).toBe('Work'));
  await act(async () => {
    await stopTimer(userId, Date.now());
  });
  await waitFor(() => expect(result.current).toBeNull());
});

it('nothing runs where nobody said so', async () => {
  const {result} = await renderHookInApp(() => useRunningTimer());
  expect(result.current).toBeNull();
});
