import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {MIN_TOUCH, RADIUS} from '../../../ui/globalStyles';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {usePreference} from '../../../ui/hooks/usePreference';
import {hasWeekday, toggleWeekday, weekFrom, type WeekdayBits} from '../../../domain/weekdays';
import {getWeekdayNames, getWeekdayShortNames} from '../../../platform/dateFormat';
import {weekStartOffset, weekStartPreference} from '../../../platform/weekStart';

interface WeekdayChipsProps {
  value: WeekdayBits;
  onChange: (value: WeekdayBits) => void;
}

/** The seven weekdays, in the order the user's week runs; each on or off. */
export const WeekdayChips: React.FC<WeekdayChipsProps> = ({value, onChange}) => {
  const colors = useThemeColors();
  const first = weekStartOffset(usePreference(weekStartPreference));
  const names = getWeekdayNames();
  const short = getWeekdayShortNames();
  return (
    <View style={styles.row}>
      {weekFrom(first).map(weekday => {
        const on = hasWeekday(value, weekday);
        return (
          <Pressable
            key={weekday}
            onPress={() => onChange(toggleWeekday(value, weekday))}
            accessibilityRole="checkbox"
            accessibilityState={{checked: on}}
            accessibilityLabel={names[weekday]}
            testID={`weekday-${weekday}`}
            style={({pressed}) => [
              styles.day,
              {backgroundColor: on ? colors.accent : colors.controlFill},
              pressed ? styles.pressed : undefined,
            ]}>
            <PrimaryText
              token="meta"
              weight="semibold"
              maxFontSizeMultiplier={1.3}
              numberOfLines={1}
              color={on ? colors.onAccent : colors.secondaryText}>
              {short[weekday]}
            </PrimaryText>
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {flexDirection: 'row', gap: 6},
  day: {flex: 1, minHeight: MIN_TOUCH, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center'},
  pressed: {opacity: 0.6},
});
