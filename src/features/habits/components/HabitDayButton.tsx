import React, {memo, useCallback} from 'react';
import {Pressable, StyleSheet} from 'react-native';
import {useTranslation} from 'react-i18next';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {MIN_TOUCH, SPACE} from '../../../ui/globalStyles';
import type {DayMark} from '../../../domain/habitDays';
import type {HabitData, HabitEntryData} from '../../../domain/habits';
import type {IsoDay} from '../../../domain/types';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {useHabitWords} from '../hooks/useHabitWords';
import {DayMarkView} from './DayMarkView';

/** What a tap and a long press on a habit's day do (useHabitTicking). */
export interface HabitDayHandlers {
  onTap: (habit: HabitData, day: IsoDay, entry: HabitEntryData | undefined) => void;
  onOpenDay: (habit: HabitData, day: IsoDay, entry: HabitEntryData | undefined) => void;
}

interface HabitDayButtonProps extends HabitDayHandlers {
  habit: HabitData;
  day: IsoDay;
  mark: DayMark;
  entry: HabitEntryData | undefined;
  /** A month's cell is as wide as its column allows; a list's is 48. */
  width?: number | 'auto';
  /** The date over the mark, in a month. */
  caption?: string;
  /** Today's: its date in the accent. */
  strong?: boolean;
}

/** One habit on one day, to tick: a 48 target round the mark. A long press says more about the day. */
export const HabitDayButton: React.FC<HabitDayButtonProps> = memo(
  ({habit, day, mark, entry, width = MIN_TOUCH, caption, strong = false, onTap, onOpenDay}) => {
    const {t} = useTranslation();
    const colors = useThemeColors();
    const {markWords} = useHabitWords();
    const tap = useCallback(() => onTap(habit, day, entry), [onTap, habit, day, entry]);
    const open = useCallback(() => onOpenDay(habit, day, entry), [onOpenDay, habit, day, entry]);
    const isNumber = habit.kind === 'number';
    return (
      <Pressable
        onPress={tap}
        onLongPress={open}
        accessibilityRole={isNumber ? 'button' : 'checkbox'}
        accessibilityState={isNumber ? undefined : {checked: entry?.state === 'done'}}
        accessibilityLabel={t('habits.daySpoken', {
          title: habit.title,
          day: formatDisplayDate(day, 'weekdayLong'),
          how: markWords(habit, mark, entry),
        })}
        accessibilityActions={[{name: 'longpress', label: t('habits.moreAboutDay')}]}
        onAccessibilityAction={event => {
          if (event.nativeEvent.actionName === 'longpress') {
            open();
          }
        }}
        testID={`habit-day-${habit.id}-${day}`}
        style={({pressed}) => [
          styles.button,
          width === 'auto' ? styles.fill : {width},
          pressed ? styles.pressed : undefined,
        ]}>
        {caption ? (
          <PrimaryText
            token="micro"
            weight={strong ? 'semibold' : 'medium'}
            color={strong ? colors.accent : colors.secondaryText}
            maxFontSizeMultiplier={1.3}>
            {caption}
          </PrimaryText>
        ) : null}
        <DayMarkView
          mark={mark}
          color={habit.color}
          amount={isNumber && entry?.state === 'done' ? entry.value : undefined}
          over={mark === 'short' && habit.targetKind === 'atMost'}
        />
      </Pressable>
    );
  },
);

const styles = StyleSheet.create({
  button: {minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center'},
  fill: {flex: 1, gap: 2, paddingVertical: SPACE.xs},
  pressed: {opacity: 0.5},
});
