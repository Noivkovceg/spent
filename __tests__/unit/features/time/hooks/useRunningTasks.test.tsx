/** Which tasks a timer runs on (Spent, stage 4): two may run at once, and one may run on no task. */
import {act, waitFor} from '@testing-library/react-native';
import {createTask} from '../../../../../src/data/services/taskService';
import {startTimer, stopTimer} from '../../../../../src/data/services/timeService';
import {useRunningTasks} from '../../../../../src/features/time/hooks/useRunningTasks';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

it('names the entry of each task, so that its own timer is stopped', async () => {
  const {userId} = await seedAccounts();
  const washing = await createTask(userId, {title: 'Washing'});
  const {result} = await renderHookInApp(() => useRunningTasks());
  expect(result.current.size).toBe(0);
  let entry = '';
  await act(async () => {
    entry = await startTimer(userId, {taskId: washing});
    await startTimer(userId, {title: 'Reading'}, {meanwhile: true});
  });
  await waitFor(() => expect([...result.current]).toEqual([[washing, entry]]));
  await act(() => stopTimer(userId, Date.now(), entry).then(() => undefined));
  await waitFor(() => expect(result.current.size).toBe(0));
});
