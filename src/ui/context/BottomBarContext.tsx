import {createContext, useContext} from 'react';

/**
 * How much of the screen's bottom the floating tab bar covers, its gap and the safe area included:
 * 0 on a screen without one. The tab navigator provides it (navigation/TabBar); lists pad their end
 * by it and the add button sits above it, so nothing is ever hidden behind the bar.
 */
export const BottomBarContext = createContext(0);

export const useBottomBarSpace = (): number => useContext(BottomBarContext);

/** The room a list leaves at its end: the tab bar, the add button over it, and a row's breathing room. */
export const useListEndSpace = (): number => useBottomBarSpace() + LIST_END;

/** The add button (56), its offset (15) and some air. */
const LIST_END = 100;
