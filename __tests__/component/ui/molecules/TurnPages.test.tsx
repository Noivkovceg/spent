/** Sideways is time: which way a swipe goes, when it is one, and what the page says about it. */
import React from 'react';
import {Text} from 'react-native';
import {act, screen} from '@testing-library/react-native';
import {State} from 'react-native-gesture-handler';
import {fireGestureHandler, getByGestureTestId} from 'react-native-gesture-handler/jest-utils';
import {TurnPages} from '../../../../src/ui/molecules/TurnPages';
import {turnedPagePreference} from '../../../../src/ui/turnedPage';
import {StorageService} from '../../../../src/platform/storage';
import {renderInApp} from '../../../harness/render';

jest.mock('react-i18next', () => require('../../../harness/mocks/reactI18next'));
const mockWindow = {width: 400, height: 800, scale: 2, fontScale: 1};
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => mockWindow,
}));

const onTurn = jest.fn();
beforeEach(() => {
  onTurn.mockClear();
  turnedPagePreference.set(false);
});
afterEach(() => StorageService.removeItem('hint_seen_sideways'));

const page = (canGoForward = true, at = '2026-11-06', off = false) => (
  <TurnPages at={at} of="day" onTurn={onTurn} canGoForward={canGoForward} off={off} head={<Text>head</Text>}>
    <Text>page</Text>
  </TurnPages>
);
const swipe = (translationX: number, velocityX = 0) =>
  act(async () =>
    fireGestureHandler(getByGestureTestId('turn-pages'), [
      {state: State.BEGAN, translationX: 0},
      {state: State.ACTIVE, translationX: translationX / 2},
      {translationX, velocityX},
      {state: State.END, translationX, velocityX},
    ]),
  );

it('to the right is the time before, to the left the time after', async () => {
  await renderInApp(page());
  await swipe(120);
  await swipe(-120);
  expect(onTurn.mock.calls).toEqual([[-1], [1]]);
});

it('a short one is a page let go of, unless it was quick; one flicked back is taken back', async () => {
  await renderInApp(page());
  await swipe(60);
  await swipe(-60, 100);
  await swipe(200, -900);
  expect(onTurn).not.toHaveBeenCalled();
  await swipe(60, 900);
  await swipe(-60, -900);
  expect(onTurn.mock.calls).toEqual([[-1], [1]]);
});

it('a page with nothing in time on it cannot be swiped, and does not say so', async () => {
  const {rerender} = await renderInApp(page(true, '2026-11-06', true));
  await swipe(120);
  expect(onTurn).not.toHaveBeenCalled();
  expect(screen.queryByTestId('swipe-hint')).toBeNull();
  await rerender(page());
  await swipe(120);
  expect(onTurn).toHaveBeenCalledTimes(1);
});

it('past the last one there is nothing', async () => {
  await renderInApp(page(false));
  await swipe(-200, -900);
  expect(onTurn).not.toHaveBeenCalled();
  await swipe(200);
  expect(onTurn).toHaveBeenCalledWith(-1);
});

it('one that is broken off turns nothing', async () => {
  await renderInApp(page());
  await act(async () =>
    fireGestureHandler(getByGestureTestId('turn-pages'), [
      {state: State.BEGAN, translationX: 0},
      {state: State.ACTIVE, translationX: 200},
      {state: State.CANCELLED, translationX: 200},
    ]),
  );
  expect(onTurn).not.toHaveBeenCalled();
});

it('says that it can be swiped until it has been, and the page and its head stay through every change', async () => {
  const {rerender} = await renderInApp(page());
  expect(screen.getByTestId('swipe-hint')).toBeTruthy();
  await swipe(200);
  expect(screen.queryByTestId('swipe-hint')).toBeNull();
  await rerender(page(true, '2026-11-05'));
  await rerender(page(true, '2026-11-07'));
  expect(screen.getByText('head')).toBeTruthy();
  expect(screen.getByText('page')).toBeTruthy();
});

it('stops saying it after a few views, swiped or not', async () => {
  for (let view = 1; view <= 4; view++) {
    await renderInApp(page());
    expect(screen.getByTestId('swipe-hint')).toBeTruthy();
    await screen.unmount();
  }
  await renderInApp(page());
  expect(screen.queryByTestId('swipe-hint')).toBeNull();
});
