import React from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {Icon} from '../../../ui/atoms/Icons';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useTimeCategories} from '../../../ui/hooks/useTimeCategories';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {MIN_TOUCH, RADIUS, SPACE} from '../../../ui/globalStyles';
import type {TaskData} from '../../../domain/time';

interface DayStripProps {
  tasks: readonly TaskData[];
  /** Payments of the day that name no time. */
  timeless: number;
  onOpenTask: (task: TaskData) => void;
  onTick: (task: TaskData) => void;
  onOpenMoney: () => void;
}

/** Above the hours: what belongs to the day and to no time of it. */
export const DayStrip: React.FC<DayStripProps> = ({tasks, timeless, onOpenTask, onTick, onOpenMoney}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const categoryOf = useTimeCategories();
  if (tasks.length === 0 && timeless === 0) {
    return null;
  }
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.strip}
      contentContainerStyle={styles.row}
      testID="day-strip">
      {tasks.map(task => {
        const done = task.doneAt !== null;
        return (
          <View key={task.id} style={[styles.chip, {backgroundColor: colors.containerColor}]}>
            <Pressable
              onPress={() => onTick(task)}
              accessibilityRole="checkbox"
              accessibilityState={{checked: done}}
              accessibilityLabel={t(done ? 'tasks.markOpen' : 'tasks.markDone', {title: task.title})}
              testID={`tick-${task.id}`}
              style={styles.box}>
              <View
                style={[
                  styles.tick,
                  {borderColor: categoryOf(task.categoryId)?.color ?? colors.inputBorder},
                  done && {backgroundColor: colors.accent, borderColor: colors.accent},
                ]}>
                {done ? <Icon name="check" size={12} color={colors.onAccent} strokeWidth={3} /> : null}
              </View>
            </Pressable>
            <Pressable
              onPress={() => onOpenTask(task)}
              accessibilityRole="button"
              accessibilityLabel={task.title}
              style={styles.name}>
              <PrimaryText
                token="meta"
                weight="medium"
                color={done ? colors.secondaryText : colors.primaryText}
                numberOfLines={1}
                style={done ? styles.done : undefined}>
                {task.title}
              </PrimaryText>
            </Pressable>
          </View>
        );
      })}
      {timeless > 0 ? (
        <Pressable
          onPress={onOpenMoney}
          accessibilityRole="button"
          accessibilityLabel={t('schedule.timelessMoney', {count: timeless})}
          testID="timeless-money"
          style={[styles.chip, styles.money, {backgroundColor: colors.accentSoft}]}>
          <Icon name="wallet" size={14} color={colors.onAccentSoft} />
          <PrimaryText token="meta" weight="medium" color={colors.onAccentSoft} numberOfLines={1}>
            {t('schedule.timelessMoney', {count: timeless})}
          </PrimaryText>
        </Pressable>
      ) : null}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  // A sideways list gives way by default: the time line under it squeezed the tasks to half their height.
  strip: {flexGrow: 0, flexShrink: 0, marginBottom: SPACE.xs},
  row: {paddingHorizontal: SPACE.lg, gap: SPACE.sm},
  chip: {flexDirection: 'row', alignItems: 'center', borderRadius: RADIUS.full, minHeight: MIN_TOUCH - 4},
  money: {paddingHorizontal: SPACE.md, gap: 6},
  box: {width: 40, minHeight: MIN_TOUCH - 4, alignItems: 'center', justifyContent: 'center'},
  tick: {width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center'},
  name: {minHeight: MIN_TOUCH - 4, justifyContent: 'center', paddingRight: SPACE.lg, maxWidth: 220},
  done: {textDecorationLine: 'line-through'},
});
