import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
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
  /** The hour tapped, and what a tap does. Left out, the chart is only looked at. */
  picked?: number | null;
  onPick?: (hour: number) => void;
  /** What a screen reader hears of one hour, where each can be tapped. */
  spokenOf?: (hour: number) => string;
}

const NAMED = [0, 6, 12, 18];
const HIT = {top: 8, bottom: 20};

/** When in the day the time falls: 24 bars, midnight to midnight. */
export const HourBars: React.FC<HourBarsProps> = ({hours, busiest, spoken, picked = null, onPick, spokenOf}) => {
  const colors = useThemeColors();
  const most = Math.max(1, ...hours);
  const isBusy = (hour: number): boolean => busiest !== null && hour >= busiest.from && hour <= busiest.last;
  return (
    <View accessible={!onPick} accessibilityRole="image" accessibilityLabel={spoken}>
      <View style={styles.row}>
        {hours.map((ms, hour) => (
          <Pressable
            key={hour}
            disabled={!onPick}
            onPress={() => onPick?.(hour)}
            accessibilityRole={onPick ? 'button' : undefined}
            accessibilityLabel={spokenOf?.(hour)}
            accessibilityState={{selected: picked === hour}}
            // The bars are narrow: a finger may land a little over or under them.
            hitSlop={HIT}
            style={[styles.column, {backgroundColor: colors.controlFill}]}>
            <GrowBar
              direction="up"
              index={hour}
              share={ms / most}
              color={(picked === null ? isBusy(hour) : picked === hour) ? colors.accent : colors.heat2}
              style={styles.bar}
            />
          </Pressable>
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
