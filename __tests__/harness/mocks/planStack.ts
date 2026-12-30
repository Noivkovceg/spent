/** The calendar, habits and review pages as blanks, for suites about which routes exist. */
const Blank = () => null;

export const blankPlanStack = () => ({
  PLAN_SCREENS: [],
  TodayTab: Blank,
  CalendarTab: Blank,
  HabitsTab: Blank,
  TimeBody: Blank,
  MoneyReview: Blank,
  MoneyDetail: Blank,
  MoneyInShort: Blank,
});
