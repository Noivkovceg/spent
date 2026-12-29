import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {goalShare, type GoalNow} from '../../../domain/goalProgress';
import {GrowBar} from '../../../ui/atoms/GrowBar';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {Tick} from '../../../ui/atoms/Tick';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {MIN_TOUCH, SPACE, gs} from '../../../ui/globalStyles';
import type {Say} from '../findingText';
import {goalWords, progressWords, standingWords, subjectWords} from '../goalText';

interface GoalLineProps {
  now: GoalNow;
  say: Say;
  index: number;
  onPress: () => void;
  onTick: () => void;
}

/** A goal in one line for Today: its subject, "5 of 8" and a thin bar. It says more only when the pace is off. */
export const GoalLine: React.FC<GoalLineProps> = ({now, say, index, onPress, onTick}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const {goal, value, standing, over} = now;
  const title = goalWords(goal, now.habit, say);
  const progress = progressWords(goal, value, say);
  const stands = standingWords({direction: goal.direction, isAverage: goal.kind === 'screen'}, standing, over, say);
  const wants = standing === 'missed' || standing === 'offPace';
  if (goal.kind === 'words') {
    const done = goal.doneAt !== null;
    return (
      <View style={styles.words}>
        <View style={[styles.tick, gs.center]}>
          <Tick
            done={done}
            label={done ? t('review.markOpen', {title}) : t('review.markKept', {title})}
            onPress={onTick}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[title, stands].join(', ')}
          onPress={onPress}
          style={({pressed}) => [styles.wordsText, pressed && styles.pressed]}>
          <PrimaryText token="body" color={done ? colors.secondaryText : colors.primaryText}>
            {title}
          </PrimaryText>
        </Pressable>
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, progress, stands].filter(Boolean).join(', ')}
      onPress={onPress}
      testID={`goal-line-${goal.id}`}
      style={({pressed}) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.line}>
        <PrimaryText token="body" weight="medium" style={gs.flexShrink}>
          {subjectWords(goal, now.habit, say)}
        </PrimaryText>
        <PrimaryText token="body" variant="number" color={colors.secondaryText}>
          {progress || stands}
        </PrimaryText>
      </View>
      <View style={[styles.track, {backgroundColor: colors.controlFill}]}>
        <GrowBar
          direction="along"
          index={index}
          share={value === null ? 0 : goal.kind === 'habit' ? value / 100 : goalShare(goal.target, value)}
          color={wants ? colors.attention : colors.accent}
        />
      </View>
      {wants || (standing === 'kept' && progress !== '') ? (
        <PrimaryText token="meta" weight="medium" color={wants ? colors.attention : colors.secondaryText}>
          {stands}
        </PrimaryText>
      ) : null}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  row: {minHeight: MIN_TOUCH, justifyContent: 'center', gap: 6, paddingHorizontal: SPACE.lg, paddingVertical: 10},
  line: {flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: SPACE.md},
  track: {height: 6, borderRadius: 6, overflow: 'hidden'},
  words: {flexDirection: 'row', alignItems: 'center', gap: SPACE.md, paddingHorizontal: SPACE.lg},
  wordsText: {flex: 1, minHeight: MIN_TOUCH, justifyContent: 'center', paddingVertical: 10},
  tick: {width: 24, height: MIN_TOUCH},
  pressed: {opacity: 0.7},
});
