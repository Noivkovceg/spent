import React, {memo, useCallback} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {SPACE, gs} from '../../../ui/globalStyles';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {markOn} from '../../../domain/habitDays';
import type {HabitData} from '../../../domain/habits';
import type {IsoDay} from '../../../domain/types';
import {formatPercent} from '../../../platform/numberFormat';
import {DAY_WIDTH} from '../habitsView';
import type {HabitItem} from '../hooks/useHabits';
import {useHabitWords} from '../hooks/useHabitWords';
import {HabitDayButton, type HabitDayHandlers} from './HabitDayButton';
import {StrengthRing} from './StrengthRing';

interface HabitRowProps extends HabitDayHandlers {
  item: HabitItem;
  /** The columns, oldest first. */
  days: readonly IsoDay[];
  onOpen: (habitId: string) => void;
  /** Held down: all that can be done with it. */
  onMenu: (habit: HabitData) => void;
}

/** One habit in the list: its strength round its icon, its name, and the last days to tick. */
export const HabitRow: React.FC<HabitRowProps> = memo(({item, days, onOpen, onMenu, onTap, onOpenDay}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const {rhythm} = useHabitWords();
  const {habit, strength} = item;
  const percent = formatPercent(strength * 100);
  const open = useCallback(() => onOpen(habit.id), [onOpen, habit.id]);
  const openMenu = useCallback(() => onMenu(habit), [onMenu, habit]);
  return (
    <View style={styles.row} testID={`habit-${habit.id}`}>
      <Pressable
        onPress={open}
        onLongPress={openMenu}
        delayLongPress={350}
        accessibilityActions={[{name: 'menu', label: t('common.moreActions')}]}
        onAccessibilityAction={openMenu}
        accessibilityRole="button"
        accessibilityLabel={t('habits.rowSpoken', {title: habit.title, strength: percent, rhythm: rhythm(habit)})}
        style={({pressed}) => [styles.head, pressed ? styles.pressed : undefined]}>
        <StrengthRing strength={strength} color={habit.color} icon={habit.icon} />
        <View style={gs.flex1}>
          <PrimaryText token="body" weight="medium" numberOfLines={2}>
            {habit.title}
          </PrimaryText>
          <PrimaryText token="meta" variant="number" color={colors.secondaryText}>
            {percent}
          </PrimaryText>
        </View>
      </Pressable>
      {days.map(day => (
        <HabitDayButton
          key={day}
          habit={habit}
          day={day}
          mark={markOn(item.days, day)}
          entry={item.said.get(day)}
          width={DAY_WIDTH}
          onTap={onTap}
          onOpenDay={onOpenDay}
        />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'center', paddingLeft: SPACE.md, minHeight: 64},
  head: {flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10},
  pressed: {opacity: 0.6},
});
