import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {goalShare, type GoalWeek} from '../../../domain/goalProgress';
import type {TimeGoalData} from '../../../domain/goals';
import {lastDayOf} from '../../../domain/period';
import {MINUTE_MS} from '../../../domain/time';
import type {CategoryRef} from '../../../domain/types';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {GrowBar} from '../../../ui/atoms/GrowBar';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {RowTile} from '../../../ui/molecules/Row';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {SPACE} from '../../../ui/globalStyles';
import type {Say} from '../findingText';
import {standingWords} from '../goalText';

interface TimeGoalRowProps {
  goal: TimeGoalData;
  weeks: readonly GoalWeek[];
  say: Say;
  category: CategoryRef | undefined;
  onPress: () => void;
}

const isShort = ({standing}: GoalWeek): boolean => standing === 'missed' || standing === 'offPace';

/** One weekly goal: over a single week how far it is and what is left, over a month its weeks side by side. */
export const TimeGoalRow: React.FC<TimeGoalRowProps> = ({goal, weeks, say, category, onPress}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const name = goal.title || say.category(goal.categoryId);
  const length = say.length(goal.minutes * MINUTE_MS);
  const asked = goal.kind === 'atMost' ? t('review.aWeekAtMost', {length}) : t('review.aWeekAtLeast', {length});
  const [only] = weeks;
  const single = weeks.length === 1 && only ? only : null;

  /** What is left of one week's time, or still to be done; null once it is settled. */
  const rest = (week: GoalWeek): string | null => {
    const minutes = goal.minutes - week.minutes;
    if (week.over || minutes <= 0) {
      return null;
    }
    const amount = say.length(minutes * MINUTE_MS);
    return goal.kind === 'atMost' ? t('review.left', {amount}) : t('review.toGo', {amount});
  };
  const standing = (week: GoalWeek) =>
    standingWords({direction: goal.kind, isAverage: false}, week.standing, week.over, say);

  const ended = weeks.filter(week => week.over);
  const kept = ended.filter(week => week.standing === 'kept').length;
  const spoken = single
    ? [say.length(single.minutes * MINUTE_MS), rest(single), standing(single)]
    : [
        ...(ended.length > 0 ? [t('review.weeksKept', {kept, weeks: ended.length})] : []),
        ...weeks.map(week =>
          t('review.weekSpoken', {
            from: formatDisplayDate(week.week.start, 'dayMonth'),
            to: formatDisplayDate(lastDayOf(week.week), 'dayMonth'),
            length: say.length(week.minutes * MINUTE_MS),
            standing: week.over ? standing(week) : t('review.weekRunning'),
          }),
        ),
      ];
  // The goal's line stands inside the columns: the fullest week has the whole height, at least the goal.
  const most = Math.max(goal.minutes, ...weeks.map(week => week.minutes));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[name, asked, ...spoken].filter(Boolean).join(', ')}
      onPress={onPress}
      testID={`time-goal-${goal.id}`}
      style={({pressed}) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.head}>
        <RowTile
          icon={category ? undefined : 'timer'}
          dynamicIcon={category?.icon}
          tint={category?.color ?? colors.accent}
        />
        <View style={styles.names}>
          <PrimaryText token="body" weight="medium">
            {name}
          </PrimaryText>
          <PrimaryText token="meta" color={colors.secondaryText}>
            {asked}
          </PrimaryText>
        </View>
      </View>
      {single ? (
        <>
          <View style={[styles.track, {backgroundColor: colors.controlFill}]}>
            <GrowBar
              direction="along"
              share={goalShare(goal.minutes, single.minutes)}
              color={isShort(single) ? colors.attention : colors.accent}
            />
          </View>
          <View style={styles.line}>
            <PrimaryText token="meta" variant="number" color={colors.secondaryText}>
              {[say.length(single.minutes * MINUTE_MS), rest(single)].filter(Boolean).join(' · ')}
            </PrimaryText>
            <PrimaryText token="meta" weight="medium" color={isShort(single) ? colors.attention : colors.secondaryText}>
              {standing(single)}
            </PrimaryText>
          </View>
        </>
      ) : weeks.length > 0 ? (
        <>
          <View style={styles.weeks}>
            {weeks.map((week, index) => (
              <View key={week.week.start} style={styles.week}>
                <View style={styles.column}>
                  <View
                    style={[
                      styles.goalLine,
                      {bottom: `${(goal.minutes / most) * 100}%`, backgroundColor: colors.inputBorder},
                    ]}
                  />
                  <GrowBar
                    direction="up"
                    index={index}
                    share={week.minutes / most}
                    color={week.over && week.standing === 'missed' ? colors.attention : colors.accent}
                    testID={`week-${week.week.start}`}
                  />
                </View>
                <PrimaryText token="micro" color={colors.secondaryText} numberOfLines={1} maxFontSizeMultiplier={1.3}>
                  {formatDisplayDate(week.week.start, 'dayMonth')}
                </PrimaryText>
              </View>
            ))}
          </View>
          {ended.length > 0 ? (
            <PrimaryText token="meta" weight="medium" color={colors.secondaryText}>
              {t('review.weeksKept', {kept, weeks: ended.length})}
            </PrimaryText>
          ) : null}
        </>
      ) : null}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  row: {paddingHorizontal: SPACE.lg, paddingVertical: SPACE.md, gap: SPACE.sm},
  pressed: {opacity: 0.7},
  head: {flexDirection: 'row', alignItems: 'center', gap: SPACE.md},
  names: {flex: 1, gap: 2},
  track: {height: 8, borderRadius: 6, overflow: 'hidden'},
  line: {flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: SPACE.md},
  weeks: {flexDirection: 'row', gap: SPACE.sm, marginTop: SPACE.xs},
  week: {flex: 1, alignItems: 'center', gap: SPACE.xs},
  column: {height: 64, width: '100%', maxWidth: 40, justifyContent: 'flex-end'},
  goalLine: {position: 'absolute', start: -4, end: -4, height: 1},
});
