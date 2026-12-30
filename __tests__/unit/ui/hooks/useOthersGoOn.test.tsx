/** A timer started beside others: they run on, that is said, and one press stops them. */
import {act, fireEvent, screen} from '@testing-library/react-native';
import {getRunningEntries, getTimeEntryById, startTimer} from '../../../../src/data/services/timeService';
import {MINUTE_MS} from '../../../../src/domain/time';
import {useOthersGoOn} from '../../../../src/ui/hooks/useOthersGoOn';
import {seedAccounts} from '../../../harness/accountsSeed';
import {setMockTranslations} from '../../../harness/mocks/reactI18next';
import {renderHookInApp} from '../../../harness/render';

jest.mock('react-i18next', () => require('../../../harness/mocks/reactI18next'));

let userId: string;
beforeEach(async () => {
  jest.useFakeTimers({advanceTimers: true});
  setMockTranslations({
    'time.goesOnToo': '{{title}} goes on too',
    'time.othersGoOnToo': '{{total}} others go on too',
    'time.stopOf': 'Stop {{title}}',
  });
  userId = (await seedAccounts()).userId;
});
afterEach(() => {
  setMockTranslations({});
  jest.useRealTimers();
});

const say = async (startedId: string) => {
  const onFailed = jest.fn().mockResolvedValue(undefined);
  const {result} = await renderHookInApp(() => useOthersGoOn(onFailed));
  await act(async () => result.current(startedId));
};
const running = async () => (await getRunningEntries(userId)).map(({title}) => title);
const press = async (name: string) => {
  await fireEvent.press(screen.getByRole('button', {name}));
  await act(() => jest.advanceTimersByTimeAsync(100));
};

it('the only one says nothing', async () => {
  await say(await startTimer(userId, {title: 'Read'}));
  expect(screen.queryByRole('button')).toBeNull();
});

it('names the one that goes on, and stops it at the moment the new one began', async () => {
  const walk = await startTimer(userId, {title: 'Walk'}, {startAt: Date.now() - 10 * MINUTE_MS});
  await say(await startTimer(userId, {title: 'Read'}));
  const changedOver = Date.now();
  expect(screen.getByText('Walk goes on too')).toBeTruthy();
  await act(() => jest.advanceTimersByTimeAsync(3000));
  await press('Stop Walk');
  expect(await running()).toEqual(['Read']);
  expect(Math.abs((await getTimeEntryById(walk))!.endAt! - changedOver)).toBeLessThan(2000);
});

it('counts several, and stops them all; one with no name has words of its own', async () => {
  await startTimer(userId, {title: ''}, {startAt: Date.now() - 10 * MINUTE_MS});
  await say(await startTimer(userId, {title: 'Walk'}, {startAt: Date.now() - 5 * MINUTE_MS}));
  expect(screen.getByText('time.unnamedGoesOnToo')).toBeTruthy();
  await say(await startTimer(userId, {title: 'Read'}));
  expect(screen.getByText('2 others go on too')).toBeTruthy();
  await press('time.stopOthers');
  expect(await running()).toEqual(['Read']);
});
