import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {IconButton} from '../../../ui/atoms/IconButton';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {hexToRgba} from '../../../ui/colorUtils';
import {gs} from '../../../ui/globalStyles';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import type {IsoDay} from '../../../domain/types';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {DAY_WIDTH} from '../habitsView';

interface HabitDayNamesProps {
  days: readonly IsoDay[];
  today: IsoDay;
  /** To the days before these, or after. */
  onTurn: (delta: -1 | 1) => void;
}

/** Over the list's columns: the weekday and the date, today's in the accent. Each tick says its own day aloud. */
export const HabitDayNames: React.FC<HabitDayNamesProps> = ({days, today, onTurn}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const further = !days.includes(today);
  return (
    <View style={styles.row}>
      <View style={[gs.flex1, styles.turn]}>
        <IconButton icon="chevron-left" accessibilityLabel={t('habits.earlierDays')} onPress={() => onTurn(-1)} />
        <IconButton
          icon="chevron-right"
          accessibilityLabel={further ? t('habits.laterDays') : t('habits.laterDaysUnavailable')}
          onPress={further ? () => onTurn(1) : () => undefined}
          color={further ? undefined : hexToRgba(colors.primaryText, 0.38)}
        />
      </View>
      <View style={styles.days} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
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
    </View>
  );
};

const styles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'center', paddingTop: 4},
  turn: {flexDirection: 'row'},
  days: {flexDirection: 'row'},
  day: {width: DAY_WIDTH, alignItems: 'center'},
});
