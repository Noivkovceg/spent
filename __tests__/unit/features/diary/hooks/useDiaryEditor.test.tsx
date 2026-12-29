/** An entry being written: when it is written down, and what of it (its page is DiaryEntryScreen's test). */
import '../../../../../src/i18n';
import {act} from '@testing-library/react-native';
import * as service from '../../../../../src/data/services/diaryService';
import {useDiaryEditor} from '../../../../../src/features/diary/hooks/useDiaryEditor';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

const mockListeners = new Map<string, () => void>();
const mockNavigation = {
  addListener: (event: string, listener: () => void) => {
    mockListeners.set(event, listener);
    return () => mockListeners.delete(event);
  },
};
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
}));
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));

beforeEach(() => jest.useFakeTimers({now: new Date('2026-11-06T21:30:00'), advanceTimers: true}));
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const start = async () => {
  const {userId} = await seedAccounts();
  const {result} = await renderHookInApp(() => useDiaryEditor(null, {day: '2026-11-06', minute: 1290, isList: false}));
  const rest = () => act(() => jest.advanceTimersByTimeAsync(700));
  return {userId, result, rest};
};

it('keys in a row are one write, and only what changed is written after the first', async () => {
  const create = jest.spyOn(service, 'createDiaryEntry');
  const update = jest.spyOn(service, 'updateDiaryEntry');
  const {userId, result, rest} = await start();
  for (const body of ['R', 'Ra', 'Rain']) {
    await act(async () => result.current.change({body}));
  }
  expect(result.current.saved).toBe(false);
  await rest();
  expect(create).toHaveBeenCalledTimes(1);
  expect(result.current.saved).toBe(true);
  await act(async () => result.current.change({color: 'blue'}));
  await rest();
  expect(update.mock.calls.map(([, patch]) => patch)).toEqual([{color: 'blue'}]);
  expect(await service.getDiary(userId)).toMatchObject([{body: 'Rain', color: 'blue', minute: 1290}]);
});

it('text becomes a list and text again, without the lines nothing was written on', async () => {
  const {result} = await start();
  await act(async () => result.current.change({body: 'Tree\n\nLights'}));
  await act(async () => result.current.toggleList());
  expect(result.current.draft).toMatchObject({isList: true, body: '[ ] Tree\n[ ] Lights'});
  await act(async () => result.current.change({body: '[x] Tree\n[ ] Lights\n[ ] '}));
  await act(async () => result.current.toggleList());
  expect(result.current.draft).toMatchObject({isList: false, body: 'Tree\nLights'});
});

it('its menu acts on what was just typed, and once it is deleted from there nothing more is written', async () => {
  const {userId, result, rest} = await start();
  const act1 = jest.fn();
  await act(async () => result.current.withEntry(act1));
  expect(act1).not.toHaveBeenCalled(); // nothing written yet, so nothing to act on
  await act(async () => result.current.change({body: 'Rain'}));
  await act(async () => result.current.withEntry(act1));
  expect(act1).toHaveBeenCalledWith(expect.objectContaining({body: 'Rain', userId}));
  await act(async () => {
    result.current.close();
    result.current.change({body: 'More'});
  });
  await rest();
  expect(await service.getDiary(userId)).toMatchObject([{body: 'Rain'}]);
});
