import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {PrimaryText} from '../atoms/PrimaryText';
import {useThemeColors} from '../hooks/useThemeColors';
import {formatDisplayDate} from '../../platform/dateFormat';

interface WeekHoursProps {
  rows: ReadonlyArray<{key: string; label: string; hours: readonly number[]}>;
  /** The picture in words: a screen reader hears this once. */
  spoken: string;
  /** The square tapped: its row's key and its hour. */
  picked?: {key: string; hour: number} | null;
  onPick?: (at: {key: string; hour: number}) => void;
}

const NAMED = [0, 6, 12, 18];
/** Room for a day's short name, and between two squares. */
const DAY = 32;
const GAP = 2;

/** Each day a line of 24 squares, midnight to midnight: the fuller the hour, the stronger its colour. */
export const WeekHours: React.FC<WeekHoursProps> = ({rows, spoken, picked = null, onPick}) => {
  const colors = useThemeColors();
  const most = Math.max(1, ...rows.flatMap(({hours}) => hours));
  const heats = [colors.heat1, colors.heat2, colors.heat3, colors.heat4];
  const tint = (ms: number): string =>
    ms <= 0
      ? colors.controlFill
      : (heats[Math.min(heats.length - 1, Math.floor((ms / most) * heats.length))] ?? colors.heat4);
  // The squares are smaller than a finger, so the row says which one was meant.
  const [width, setWidth] = useState(0);
  const pick = (key: string, touch: number): void => {
    const each = (width - DAY - GAP * 24) / 24 + GAP;
    if (each > GAP) {
      onPick?.({key, hour: Math.min(23, Math.max(0, Math.floor((touch - DAY - GAP / 2) / each)))});
    }
  };
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={spoken}
      style={styles.rows}
      onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {rows.map(({key, label, hours}) => (
        <Pressable
          accessibilityRole="button"
          key={key}
          testID={`week-hours-${key}`}
          disabled={!onPick}
          onPress={event => pick(key, event.nativeEvent.locationX)}
          style={styles.row}>
          <View pointerEvents="none" style={styles.day}>
            <PrimaryText token="micro" color={colors.secondaryText} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              {label}
            </PrimaryText>
          </View>
          {hours.map((ms, hour) => (
            <View
              key={hour}
              pointerEvents="none"
              style={[
                styles.cell,
                {backgroundColor: tint(ms)},
                picked?.key === key && picked.hour === hour && [styles.picked, {borderColor: colors.primaryText}],
              ]}
            />
          ))}
        </Pressable>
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
  rows: {gap: 0},
  row: {flexDirection: 'row', alignItems: 'center', gap: GAP, paddingVertical: 1.5},
  day: {width: DAY},
  cell: {flex: 1, height: 18, borderRadius: 3},
  name: {flex: 1},
  picked: {borderWidth: 2},
});
