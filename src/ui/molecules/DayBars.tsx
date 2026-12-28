import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {GrowBar} from '../atoms/GrowBar';
import {PrimaryText} from '../atoms/PrimaryText';
import {useThemeColors} from '../hooks/useThemeColors';

interface DayBar {
  key: string;
  /** Under the bar; empty for a bar with no name. */
  label: string;
  spoken: string;
  ms: number;
}

interface DayBarsProps {
  bars: readonly DayBar[];
  selectedKey: string | null;
  onSelect: (key: string) => void;
}

const HEIGHT = 132;

/** Time per day as bars. A tap picks a day; the chart's own heading says its figure. */
export const DayBars: React.FC<DayBarsProps> = ({bars, selectedKey, onSelect}) => {
  const colors = useThemeColors();
  const most = Math.max(1, ...bars.map(bar => bar.ms));
  const crowded = bars.length > 10;
  return (
    <View style={crowded ? styles.closeRow : styles.row}>
      {bars.map((bar, index) => {
        const selected = bar.key === selectedKey;
        return (
          <Pressable
            key={bar.key}
            onPress={() => onSelect(bar.key)}
            accessibilityRole="button"
            accessibilityLabel={bar.spoken}
            accessibilityState={{selected}}
            style={styles.column}>
            <View style={[styles.track, {backgroundColor: crowded ? undefined : colors.controlFill}]}>
              <GrowBar
                direction="up"
                index={index}
                share={bar.ms / most}
                color={selected || selectedKey === null ? colors.accent : colors.heat2}
                style={crowded ? styles.thin : styles.wide}
              />
            </View>
            <PrimaryText
              token="micro"
              weight={selected ? 'semibold' : 'medium'}
              color={selected ? colors.primaryText : colors.secondaryText}
              // A handful of bars have room for "28 Dec" on two lines; a month's have only a number.
              numberOfLines={crowded ? 1 : 2}
              maxFontSizeMultiplier={1.3}
              style={styles.label}>
              {bar.label}
            </PrimaryText>
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {flexDirection: 'row', gap: 8},
  closeRow: {flexDirection: 'row', gap: 2},
  column: {flex: 1, alignItems: 'center'},
  track: {height: HEIGHT, width: '100%', borderRadius: 10, justifyContent: 'flex-end', overflow: 'hidden'},
  thin: {borderRadius: 3},
  wide: {borderRadius: 10},
  // A month's labels stand under every fifth day and may run past their narrow column.
  label: {marginTop: 6, minWidth: 24, textAlign: 'center'},
});
