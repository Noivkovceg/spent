import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {IconButton} from '../atoms/IconButton';
import {PrimaryText} from '../atoms/PrimaryText';
import {useThemeColors} from '../hooks/useThemeColors';
import {hexToRgba} from '../colorUtils';

interface DayTitleProps {
  title: string;
  onShift: (delta: -1 | 1) => void;
  /** Today is the last day: time cannot be spent tomorrow yet. */
  canGoForward: boolean;
}

/** The Today tab's title: the day, with a step to the day before and after. */
export const DayTitle: React.FC<DayTitleProps> = ({title, onShift, canGoForward}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  return (
    <View style={styles.row}>
      <IconButton icon="chevron-left" accessibilityLabel={t('time.previousDay')} onPress={() => onShift(-1)} />
      <PrimaryText token="screenTitle" numberOfLines={1} accessibilityRole="header" style={styles.title}>
        {title}
      </PrimaryText>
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
  title: {flexShrink: 1},
});
