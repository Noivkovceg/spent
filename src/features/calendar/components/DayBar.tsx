import React, {useMemo} from 'react';
import {StyleSheet, View} from 'react-native';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {useTimeCategories} from '../../../ui/hooks/useTimeCategories';
import type {CalendarDay} from '../../../domain/calendarDay';
import {dayShares} from '../../../domain/dayShares';
import {daySpan} from '../../../domain/time';

interface DayBarProps {
  picture: CalendarDay;
  /** How long the phone was in use; null while that is hidden or not known. */
  phoneMs: number | null;
  /** The length a full bar stands for: the longest of the month. */
  fullMs: number;
}

/** A day of the month as one bar: how long its time was, by category, and under it the phone's, thinner. */
export const DayBar: React.FC<DayBarProps> = React.memo(({picture, phoneMs, fullMs}) => {
  const colors = useThemeColors();
  const categoryOf = useTimeCategories();
  const shares = useMemo(
    () =>
      dayShares(
        picture.done.map(thing => ({
          start: thing.start,
          end: thing.end,
          categoryId: thing.kind === 'entry' ? thing.entry.categoryId : thing.task.categoryId,
        })),
        daySpan(picture.day),
      ),
    [picture],
  );
  const wide = (ms: number) => `${Math.min(100, Math.max(8, (ms / fullMs) * 100))}%` as const;
  return (
    <View style={styles.place}>
      {picture.timedMs > 0 ? (
        <View style={[styles.bar, {width: wide(picture.timedMs)}]}>
          {shares.map(({key, ms}) => (
            <View
              key={key}
              style={{flex: ms, backgroundColor: categoryOf(key || null)?.color ?? colors.secondaryText}}
            />
          ))}
        </View>
      ) : null}
      {phoneMs ? (
        <View
          testID={`phone-${picture.day}`}
          style={[styles.phone, {width: wide(phoneMs), backgroundColor: colors.secondaryText}]}
        />
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  place: {height: 16, justifyContent: 'center', alignItems: 'center', gap: 3},
  bar: {flexDirection: 'row', height: 7, borderRadius: 4, overflow: 'hidden', gap: 1},
  phone: {height: 3, borderRadius: 2, opacity: 0.6},
});
