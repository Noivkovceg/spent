import React from 'react';
import {useTranslation} from 'react-i18next';
import {periodFor, periodKeyOf, type Period} from '../../../domain/period';
import {navigate} from '../../../platform/navigationUtils';
import {ListSection} from '../../../ui/molecules/ListSection';
import {Row} from '../../../ui/molecules/Row';
import {useMonthStartDay} from '../../../ui/hooks/useMonthStartDay';
import {monthTitleOf} from '../../../ui/hooks/useMonthView';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {useTimeCategories} from '../../../ui/hooks/useTimeCategories';
import {useLatestReview} from '../hooks/useReviewMonth';
import {useSay} from '../hooks/useSay';
import {useTimeGoals} from '../hooks/useTimeGoals';
import {TimeGoalRow} from './TimeGoalRow';

/** On Stats, Time: the weekly time goals against what was done, and the way to the month's review. */
export const TimeGoalsReport: React.FC<{period: Period}> = ({period}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const say = useSay();
  const categoryOf = useTimeCategories();
  const monthStartDay = useMonthStartDay();
  const goals = useTimeGoals(period);
  const latest = useLatestReview();
  // The month on the page; one that still runs has its review in its last days.
  const shown = periodKeyOf(period.start, monthStartDay);
  const month = shown < latest ? shown : latest;
  if (!goals) {
    return null;
  }
  return (
    <>
      <ListSection title={t('review.timeGoals')}>
        {goals.map(({goal, weeks}) => (
          <TimeGoalRow
            key={goal.id}
            goal={goal}
            weeks={weeks}
            say={say}
            category={categoryOf(goal.categoryId)}
            onPress={() => navigate('TimeGoalScreen', {goalId: goal.id})}
          />
        ))}
        <Row
          icon="plus"
          tint={colors.accent}
          title={t('review.addTimeGoal')}
          subtitle={goals.length === 0 ? t('review.timeGoalsHint') : undefined}
          subtitleWraps
          chevron={false}
          onPress={() => navigate('TimeGoalScreen', {})}
          testID="add-time-goal"
        />
      </ListSection>
      <ListSection title={t('review.title')}>
        <Row
          icon="notebook-pen"
          tint={colors.accent}
          title={t('review.openReview', {month: monthTitleOf(periodFor(month, monthStartDay)).shown})}
          onPress={() => navigate('MonthReviewScreen', {month})}
          testID="open-review"
        />
      </ListSection>
    </>
  );
};
