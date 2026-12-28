import React from 'react';
import {StyleSheet, View} from 'react-native';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {gs} from '../../../ui/globalStyles';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import type {IsoDay} from '../../../domain/types';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {DAY_WIDTH} from '../habitsView';

/** Over the list's columns: the weekday and the date, today's in the accent. Each tick says its own day aloud. */
export const HabitDayNames: React.FC<{days: readonly IsoDay[]; today: IsoDay}> = ({days, today}) => {
  const colors = useThemeColors();
  return (
    <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={gs.flex1} />
      {days.map(day => {
        const color = day === today ? colors.accent : colors.secondaryText;
        return (
          <View key={day} style={styles.day}>
            <PrimaryText token="micro" color={color} maxFontSizeMultiplier={1.3} numberOfLines={1}>
              {formatDisplayDate(day, 'weekdayShort')}
            </PrimaryText>
            <PrimaryText token="meta" weight="semibold" variant="number" color={color} maxFontSizeMultiplier={1.3}>
              {String(Number(day.slice(8)))}
            </PrimaryText>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'flex-end', paddingTop: 10, paddingBottom: 4},
  day: {width: DAY_WIDTH, alignItems: 'center'},
});
