import React from 'react';
import {StyleSheet, View} from 'react-native';
import {GrowBar} from '../atoms/GrowBar';
import {PrimaryText} from '../atoms/PrimaryText';
import {useThemeColors} from '../hooks/useThemeColors';
import {formatDisplayDate} from '../../platform/dateFormat';
import type {HourSpan} from '../../domain/timeReport';

interface HourBarsProps {
  /** The time in each hour of the day, 0 to 23. */
  hours: readonly number[];
  /** The busiest hours; they are drawn in the full accent. */
  busiest: HourSpan | null;
  /** The chart in words: a screen reader hears this once instead of 24 bars. */
  spoken: string;
}

const NAMED = [0, 6, 12, 18];

/** When in the day the time falls: 24 bars, midnight to midnight. */
export const HourBars: React.FC<HourBarsProps> = ({hours, busiest, spoken}) => {
  const colors = useThemeColors();
  const most = Math.max(1, ...hours);
  const isBusy = (hour: number): boolean => busiest !== null && hour >= busiest.from && hour <= busiest.last;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={spoken}>
      <View style={styles.row}>
        {hours.map((ms, hour) => (
          <View key={hour} style={[styles.column, {backgroundColor: colors.controlFill}]}>
            <GrowBar
              direction="up"
              index={hour}
              share={ms / most}
              color={isBusy(hour) ? colors.accent : colors.heat2}
              style={styles.bar}
            />
          </View>
        ))}
      </View>
      <View style={styles.names}>
        {NAMED.map(hour => (
          <PrimaryText
            key={hour}
            token="micro"
            color={colors.secondaryText}
            maxFontSizeMultiplier={1.3}
            style={styles.name}>
            {formatDisplayDate(new Date(2026, 0, 5, hour), 'time')}
          </PrimaryText>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {flexDirection: 'row', gap: 3, height: 72},
  column: {flex: 1, justifyContent: 'flex-end', borderRadius: 4, overflow: 'hidden'},
  bar: {borderRadius: 4},
  names: {flexDirection: 'row', marginTop: 6},
  name: {flex: 1},
});
