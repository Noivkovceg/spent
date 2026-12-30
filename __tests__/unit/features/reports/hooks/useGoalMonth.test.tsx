/** Which month a goal set now is for. */
import {useGoalMonth} from '../../../../../src/features/reports/hooks/useGoalMonth';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

afterEach(() => jest.useRealTimers());

it.each([
  ['2026-11-06', '2026-11'],
  ['2026-11-28', '2026-12'],
])('on %s it is %s', async (today, month) => {
  jest.useFakeTimers({now: new Date(`${today}T12:00:00`), advanceTimers: true});
  expect((await renderHookInApp(() => useGoalMonth())).result.current).toBe(month);
});
