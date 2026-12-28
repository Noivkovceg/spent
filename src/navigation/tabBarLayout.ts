/** The floating tab bar, as the design draws it on a phone: a capsule standing off the edges. */
export const TAB_BAR_HEIGHT = 64;
/** The gap between the bar and the screen's sides. */
export const TAB_BAR_SIDE = 16;
/** The gap under it, on top of the safe area (the gesture line or the navigation buttons). */
const GAP_UNDER = 10;

/** How far the bar stands from the screen's bottom edge. */
export const tabBarBottom = (bottomInset: number): number => bottomInset + GAP_UNDER;

/** All the bar covers at the bottom of a tab screen: itself, its gap and the safe area. */
export const tabBarSpace = (bottomInset: number): number => tabBarBottom(bottomInset) + TAB_BAR_HEIGHT;

/**
 * Where the undo strip sits from the screen's bottom edge (R2, R5): just above the tab bar on a
 * tab screen, and just above the home indicator on a screen without one (an edit or detail screen).
 */
export const undoBarBottom = (bottomInset: number, tabBarShown: boolean): number =>
  tabBarShown ? tabBarSpace(bottomInset) + 8 : bottomInset + 16;
