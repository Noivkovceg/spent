import React from 'react';
import {Pressable, StyleSheet, View, type AccessibilityActionEvent} from 'react-native';
import {useTranslation} from 'react-i18next';
import {goalShare, type GoalNow} from '../../../domain/goalProgress';
import type {GoalKind} from '../../../domain/goals';
import type {CategoryRef} from '../../../domain/types';
import {GrowBar} from '../../../ui/atoms/GrowBar';
import type {IconName} from '../../../ui/atoms/IconRegistry';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {Tick} from '../../../ui/atoms/Tick';
import {RowTile} from '../../../ui/molecules/Row';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {SPACE, gs} from '../../../ui/globalStyles';
import type {Say} from '../findingText';
import {goalWords, progressWords, standingWords} from '../goalText';

const KIND_ICONS: Record<GoalKind, IconName> = {
  money: 'wallet',
  count: 'target',
  time: 'timer',
  screen: 'smartphone',
  habit: 'circle-check',
  words: 'target',
};

interface GoalRowProps {
  now: GoalNow;
  say: Say;
  category: CategoryRef | undefined;
  /** Its place in the list: the bars grow one after another. */
  index: number;
  /** Opens the goal; left out, the row only tells. */
  onPress?: () => void;
  /** Ticks own words off, or opens them again. */
  onTick: () => void;
}

/** One goal of a month: what it is, how far it is, and whether that is enough. Own words are ticked off by hand. */
export const GoalRow: React.FC<GoalRowProps> = ({now, say, category, index, onPress, onTick}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const {goal, value, standing, over} = now;
  const title = goalWords(goal, now.habit, say);
  const progress = progressWords(goal, value, say);
  const stands = standingWords({direction: goal.direction, isAverage: goal.kind === 'screen'}, standing, over, say);
  const wants = standing === 'missed' || standing === 'offPace';
  const byHand = goal.kind === 'words';
  const done = goal.doneAt !== null;
  const tickLabel = done ? t('review.markOpen', {title}) : t('review.markKept', {title});
  const onAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'tick') {
      onTick();
    }
  };
  const spoken = {
    accessible: true,
    accessibilityLabel: [title, progress, stands].filter(Boolean).join(', '),
    accessibilityActions: byHand ? [{name: 'tick', label: tickLabel}] : undefined,
    onAccessibilityAction: onAction,
    testID: `goal-${goal.id}`,
  };
  const content = (
    <>
      {byHand ? (
        <View style={[styles.tick, gs.center]}>
          <Tick done={done} label={tickLabel} onPress={onTick} />
        </View>
      ) : (
        <RowTile
          icon={category ? undefined : KIND_ICONS[goal.kind]}
          dynamicIcon={category?.icon}
          tint={category?.color ?? colors.accent}
        />
      )}
      <View style={styles.body}>
        <PrimaryText token="body" weight="medium">
          {title}
        </PrimaryText>
        {byHand || value === null ? null : (
          <View style={[styles.track, {backgroundColor: colors.controlFill}]}>
            <GrowBar
              direction="along"
              index={index}
              share={goal.kind === 'habit' ? value / 100 : goalShare(goal.target, value)}
              color={wants ? colors.attention : colors.accent}
            />
          </View>
        )}
        <View style={styles.line}>
          {progress ? (
            <PrimaryText token="meta" variant="number" color={colors.secondaryText}>
              {progress}
            </PrimaryText>
          ) : null}
          <PrimaryText token="meta" weight="medium" color={wants ? colors.attention : colors.secondaryText}>
            {stands}
          </PrimaryText>
        </View>
      </View>
    </>
  );
  return onPress ? (
    <Pressable
      {...spoken}
      accessibilityRole="button"
      accessibilityLabel={spoken.accessibilityLabel}
      onPress={onPress}
      style={({pressed}) => [styles.row, pressed && styles.pressed]}>
      {content}
    </Pressable>
  ) : (
    <View {...spoken} style={styles.row}>
      {content}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
  },
  tick: {width: 36, height: 36},
  body: {flex: 1, gap: 6},
  line: {flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: SPACE.md},
  track: {height: 8, borderRadius: 6, overflow: 'hidden'},
  pressed: {opacity: 0.7},
});
