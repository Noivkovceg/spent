import React from 'react';
import {StyleSheet, View} from 'react-native';
import {PrimaryText} from '../atoms/PrimaryText';
import {useThemeColors} from '../hooks/useThemeColors';
import {formatDisplayDate} from '../../platform/dateFormat';

interface WeekHoursProps {
  rows: ReadonlyArray<{key: string; label: string; hours: readonly number[]}>;
  /** The picture in words: a screen reader hears this once. */
  spoken: string;
}

const NAMED = [0, 6, 12, 18];

/** Each day a line of 24 squares, midnight to midnight: the fuller the hour, the stronger its colour. */
export const WeekHours: React.FC<WeekHoursProps> = ({rows, spoken}) => {
  const colors = useThemeColors();
  const most = Math.max(1, ...rows.flatMap(({hours}) => hours));
  const heats = [colors.heat1, colors.heat2, colors.heat3, colors.heat4];
  const tint = (ms: number): string =>
    ms <= 0
      ? colors.controlFill
      : (heats[Math.min(heats.length - 1, Math.floor((ms / most) * heats.length))] ?? colors.heat4);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={spoken} style={styles.rows}>
      {rows.map(({key, label, hours}) => (
        <View key={key} style={styles.row}>
          <PrimaryText
            token="micro"
            color={colors.secondaryText}
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
            style={styles.day}>
            {label}
          </PrimaryText>
          {hours.map((ms, hour) => (
            <View key={hour} style={[styles.cell, {backgroundColor: tint(ms)}]} />
          ))}
        </View>
      ))}
      <View style={styles.row}>
        <View style={styles.day} />
        {NAMED.map(hour => (
          <PrimaryText
            key={hour}
            token="micro"
            color={colors.secondaryText}
            maxFontSizeMultiplier={1.2}
            style={styles.name}>
            {formatDisplayDate(new Date(2026, 0, 5, hour), 'time')}
          </PrimaryText>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  rows: {gap: 3},
  row: {flexDirection: 'row', alignItems: 'center', gap: 2},
  day: {width: 32},
  cell: {flex: 1, height: 14, borderRadius: 3},
  name: {flex: 1},
});
