import React, {type ComponentProps} from 'react';
import {BlockNow} from '../features/calendar/components/BlockNow';
import {BlocksReport} from '../features/calendar/components/BlocksReport';
import {BlockRuleScreen} from '../features/calendar/screens/BlockRuleScreen';
import {BlockScreen} from '../features/calendar/screens/BlockScreen';
import {CalendarScreen} from '../features/calendar/screens/CalendarScreen';
import {WeekPlanScreen} from '../features/calendar/screens/WeekPlanScreen';
import {DiaryToday} from '../features/diary/components/DiaryToday';
import {DiaryEntryScreen} from '../features/diary/screens/DiaryEntryScreen';
import {DiaryScreen} from '../features/diary/screens/DiaryScreen';
import {HabitsToday} from '../features/habits/components/HabitsToday';
import {HabitFormScreen} from '../features/habits/screens/HabitFormScreen';
import {HabitScreen} from '../features/habits/screens/HabitScreen';
import {HabitsScreen} from '../features/habits/screens/HabitsScreen';
import {LoopImportScreen} from '../features/habits/screens/LoopImportScreen';
import {MoneyDetailScreen} from '../features/reports/screens/MoneyDetailScreen';
import {InShort} from '../features/review/components/InShort';
import {QuietTimes} from '../features/review/components/QuietTimes';
import {ReviewCard} from '../features/review/components/ReviewCard';
import {ReviewLink} from '../features/review/components/ReviewLink';
import {SwapFor} from '../features/review/components/SwapFor';
import {TimeGoalsReport} from '../features/review/components/TimeGoalsReport';
import {MonthGoalScreen} from '../features/review/screens/MonthGoalScreen';
import {YearReviewScreen} from '../features/review/screens/YearReviewScreen';
import {MonthReviewScreen} from '../features/review/screens/MonthReviewScreen';
import {TimeGoalScreen} from '../features/review/screens/TimeGoalScreen';
import {TogetherScreen} from '../features/review/screens/TogetherScreen';
import {AppUseScreen} from '../features/time/screens/AppUseScreen';
import {FigureScreen} from '../features/time/screens/FigureScreen';
import {ScreenReportBody} from '../features/time/screens/ScreenReportBody';
import {TasksScreen} from '../features/time/screens/TasksScreen';
import {TimeReportBody} from '../features/time/screens/TimeReportBody';
import {TodayScreen} from '../features/time/screens/TodayScreen';
import type {HomeStackParamList} from './types';

/**
 * The calendar, the habits, the diary and the monthly review: their pages, and the parts of them that stand on
 * Today and Stats. No feature imports another, so they meet here.
 */
export const PLAN_SCREENS: readonly {name: keyof HomeStackParamList; component: React.ComponentType}[] = [
  {name: 'WeekPlanScreen', component: WeekPlanScreen},
  {name: 'BlockRuleScreen', component: BlockRuleScreen},
  {name: 'BlockScreen', component: BlockScreen},
  {name: 'HabitScreen', component: HabitScreen},
  {name: 'HabitFormScreen', component: HabitFormScreen},
  {name: 'LoopImportScreen', component: LoopImportScreen},
  {name: 'MonthReviewScreen', component: MonthReviewScreen},
  {name: 'YearReviewScreen', component: YearReviewScreen},
  {name: 'MonthGoalScreen', component: MonthGoalScreen},
  {name: 'TimeGoalScreen', component: TimeGoalScreen},
  {name: 'AppUseScreen', component: AppUseScreen},
  {name: 'FigureScreen', component: FigureScreen},
  {name: 'TogetherScreen', component: TogetherScreen},
  {name: 'TasksScreen', component: TasksScreen},
  {name: 'DiaryScreen', component: DiaryScreen},
  {name: 'DiaryEntryScreen', component: DiaryEntryScreen},
];

const TODAY_PARTS = {blocks: BlockNow, habits: HabitsToday, review: ReviewCard, diary: DiaryToday};
const REPORT_PARTS = {blocks: BlocksReport, goals: TimeGoalsReport, inShort: InShort};

export const TodayTab = () => <TodayScreen parts={TODAY_PARTS} />;
export const CalendarTab = CalendarScreen;
export const HabitsTab = () => <HabitsScreen suggestions={QuietTimes} />;
export const PhoneBody = (props: ComponentProps<typeof ScreenReportBody>) => (
  <ScreenReportBody {...props} inShort={InShort} />
);
export const MoneyReview = ReviewLink;
export const MoneyInShort = InShort;
export const MoneyDetail = () => <MoneyDetailScreen swap={SwapFor} />;
export const TimeBody = (props: ComponentProps<typeof TimeReportBody>) => (
  <TimeReportBody {...props} parts={REPORT_PARTS} />
);
