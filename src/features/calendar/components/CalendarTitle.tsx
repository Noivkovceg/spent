import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {Icon} from '../../../ui/atoms/Icons';
import {IconButton} from '../../../ui/atoms/IconButton';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {MIN_TOUCH, SPACE} from '../../../ui/globalStyles';
import type {CalendarSpan} from '../hooks/useCalendarView';

interface CalendarTitleProps {
  title: string;
  span: CalendarSpan;
  onStep: (delta: -1 | 1) => void;
  onPickDate: () => void;
}

/** ‹ Today ›: the days shown, a step to the ones before and after, and a tap on the name for any other. */
export const CalendarTitle: React.FC<CalendarTitleProps> = ({title, span, onStep, onPickDate}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const before = {
    day: t('time.previousDay'),
    week: t('schedule.previousWeek'),
    month: t('home.previousMonth'),
  };
  const after = {day: t('time.nextDay'), week: t('schedule.nextWeek'), month: t('home.nextMonth')};
  return (
    <View style={styles.row}>
      <IconButton icon="chevron-left" accessibilityLabel={before[span]} onPress={() => onStep(-1)} />
      <Pressable
        onPress={onPickDate}
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityHint={t('schedule.pickDateHint')}
        testID="calendar-title"
        style={({pressed}) => [styles.title, pressed && styles.pressed]}>
        <PrimaryText token="screenTitle" numberOfLines={1} adjustsFontSizeToFit style={styles.words}>
          {title}
        </PrimaryText>
        <Icon name="chevron-down" size={20} color={colors.primaryText} />
      </Pressable>
      <IconButton icon="chevron-right" accessibilityLabel={after[span]} onPress={() => onStep(1)} />
    </View>
  );
};

const styles = StyleSheet.create({
  // The first arrow's glyph sits on the gutter, as a back button's does.
  row: {flexDirection: 'row', alignItems: 'center', flexShrink: 1, marginLeft: -12},
  title: {flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: SPACE.xs, minHeight: MIN_TOUCH},
  words: {flexShrink: 1},
  pressed: {opacity: 0.6},
});
