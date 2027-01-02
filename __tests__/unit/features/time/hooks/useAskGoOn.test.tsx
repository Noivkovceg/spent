/** Going on with what was stopped: a slip asks nothing, and later only the user knows whether the time counts. */
import {useAskGoOn} from '../../../../../src/features/time/hooks/useAskGoOn';
import {HOUR_MS, SLIP_MS} from '../../../../../src/domain/time';
import {timerGoOnPreference} from '../../../../../src/platform/timerPreferences';
import {answerDialogs, dialogsShown, resetDialogs} from '../../../../harness/mocks/dialogs';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('../../../../../src/ui/context/DialogContext', () =>
  require('../../../../harness/mocks/dialogs').dialogContextMock(),
);
beforeEach(() => {
  resetDialogs();
  jest.spyOn(Date, 'now').mockReturnValue(new Date(2026, 10, 6, 12).getTime());
});
afterEach(() => {
  timerGoOnPreference.set('ask');
  jest.restoreAllMocks();
});

const ask = async () => (await renderHookInApp(() => useAskGoOn())).result.current;

it('a stop taken back within two minutes counts, and nothing is asked', async () => {
  const goOn = await ask();
  expect(await goOn(Date.now() - SLIP_MS)).toBe('count');
  expect(dialogsShown()).toEqual([]);
});

it('later the user says whether the time since counts, or neither', async () => {
  const goOn = await ask();
  answerDialogs(['ok', 'cancel', 'dismissed']);
  const answers = [];
  for (let i = 0; i < 3; i++) {
    answers.push(await goOn(Date.now() - HOUR_MS));
  }
  expect(answers).toEqual(['count', 'fresh', null]);
  expect(dialogsShown()[0]).toMatchObject({
    message: 'time.goOnAsk',
    okLabel: 'time.goOnCount',
    cancelLabel: 'time.goOnFresh',
  });
});

it('answered once for all in Settings, it is not asked; a slip still counts', async () => {
  const goOn = await ask();
  timerGoOnPreference.set('fresh');
  expect(await goOn(Date.now() - HOUR_MS)).toBe('fresh');
  expect(await goOn(Date.now() - SLIP_MS)).toBe('count');
  timerGoOnPreference.set('count');
  expect(await goOn(Date.now() - HOUR_MS)).toBe('count');
  expect(dialogsShown()).toEqual([]);
});
