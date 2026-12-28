/** How far the tasks in a list are (Spent, stage 4), a running timer by the time now. */
import {waitFor} from '@testing-library/react-native';
import {createTask, getTasks} from '../../../../../src/data/services/taskService';
import {startTimer} from '../../../../../src/data/services/timeService';
import {useTaskProgress} from '../../../../../src/features/time/hooks/useTaskProgress';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

it('counts the steps, and the timer that runs on it', async () => {
  const {userId} = await seedAccounts();
  const trip = await createTask(userId, {title: 'Trip'});
  await createTask(userId, {title: 'Bags', parentId: trip});
  await createTask(userId, {title: 'Plain'});
  const now = Date.now();
  await startTimer(userId, {taskId: trip}, {now: now - 600_000});
  const tasks = await getTasks(userId, 0);
  const {result} = await renderHookInApp(() => useTaskProgress(tasks, now));
  await waitFor(() => expect(result.current.size).toBe(1));
  expect(result.current.get(trip)).toEqual({steps: 1, stepsDone: 0, usedMs: 600_000});
});
