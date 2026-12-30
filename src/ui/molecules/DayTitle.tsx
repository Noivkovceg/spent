import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {Icon} from '../atoms/Icons';
import {IconButton} from '../atoms/IconButton';
import {PrimaryText} from '../atoms/PrimaryText';
import {useThemeColors} from '../hooks/useThemeColors';
import {hexToRgba} from '../colorUtils';
import {MIN_TOUCH, SPACE} from '../globalStyles';

interface DayTitleProps {
  title: string;
  onShift: (delta: -1 | 1) => void;
  /** Opens the calendar, to go to any other day. */
  onPick: () => void;
  /** Today is the last day: time cannot be spent tomorrow yet. */
  canGoForward: boolean;
}

/** The Today tab's title: the day, a step to the one before and after, and a tap on it for any other. */
export const DayTitle: React.FC<DayTitleProps> = ({title, onShift, onPick, canGoForward}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  return (
    <View style={styles.row}>
      <IconButton icon="chevron-left" accessibilityLabel={t('time.previousDay')} onPress={() => onShift(-1)} />
      <Pressable
        onPress={onPick}
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityHint={t('schedule.pickDateHint')}
        testID="day-title"
        style={({pressed}) => [styles.title, pressed && styles.pressed]}>
        <PrimaryText token="screenTitle" numberOfLines={1} adjustsFontSizeToFit style={styles.words}>
          {title}
        </PrimaryText>
        <Icon name="chevron-down" size={20} color={colors.primaryText} />
      </Pressable>
      <IconButton
        icon="chevron-right"
        accessibilityLabel={canGoForward ? t('time.nextDay') : t('time.nextDayUnavailable')}
        onPress={canGoForward ? () => onShift(1) : () => undefined}
        color={canGoForward ? undefined : hexToRgba(colors.primaryText, 0.38)}
      />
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
