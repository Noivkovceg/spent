/**
 * The floating tab bar's place (the design's capsule): each tab is a target of at least 48, the bar
 * stands clear of the gesture line, and what a screen leaves free under its list is all the bar covers.
 */
import {TAB_BAR_HEIGHT, tabBarBottom, tabBarSpace, undoBarBottom} from '../../../src/navigation/tabBarLayout';

it('is tall enough to touch', () => {
  expect(TAB_BAR_HEIGHT).toBeGreaterThanOrEqual(48);
});

it.each([0, 24, 34])('over a %d inset the bar stands above it, and a screen leaves room for all of it', inset => {
  expect(tabBarBottom(inset)).toBeGreaterThan(inset);
  expect(tabBarSpace(inset)).toBe(tabBarBottom(inset) + TAB_BAR_HEIGHT);
});

it('the undo strip sits above the bar where there is one, and above the safe area where there is none', () => {
  expect(undoBarBottom(24, true)).toBeGreaterThan(tabBarSpace(24));
  expect(undoBarBottom(24, false)).toBeGreaterThan(24);
  expect(undoBarBottom(24, false)).toBeLessThan(tabBarSpace(24));
});
