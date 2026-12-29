import React from 'react';
import {useTranslation} from 'react-i18next';
import type {Period} from '../../../domain/period';
import {navigate} from '../../../platform/navigationUtils';
import {ListSection} from '../../../ui/molecules/ListSection';
import {Row} from '../../../ui/molecules/Row';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {useTimeCategories} from '../../../ui/hooks/useTimeCategories';
import {useSay} from '../hooks/useSay';
import {useTimeGoals} from '../hooks/useTimeGoals';
import {ReviewLink} from './ReviewLink';
import {TimeGoalRow} from './TimeGoalRow';

/** On Stats, Time: the weekly time goals against what was done, and the way to the month's review. */
export const TimeGoalsReport: React.FC<{period: Period}> = ({period}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const say = useSay();
  const categoryOf = useTimeCategories();
  const goals = useTimeGoals(period);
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
      <ReviewLink period={period} />
    </>
  );
};
