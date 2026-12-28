import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {Icon} from '../../../ui/atoms/Icons';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useFormatAmount} from '../../../ui/hooks/useFormatAmount';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';

/** What the days shown came to: how long was timed, and what was spent. */
export const SpanSummary: React.FC<{title: string; ms: number; spent: number}> = ({title, ms, spent}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const length = useFormatDuration()(ms);
  const formatAmount = useFormatAmount();
  // More came back than went out: said as on Money, not as a spending below nothing.
  const amount = spent < 0 ? t('refund.back', {amount: formatAmount(-spent)}) : formatAmount(spent);
  return (
    <View
      accessible
      accessibilityLabel={[
        title,
        t('schedule.timedSpoken', {length}),
        spent < 0 ? amount : t('time.spentDuring', {amount}),
      ].join(', ')}
      testID="span-summary"
      style={styles.words}>
      <PrimaryText token="meta" weight="semibold">
        {title}
      </PrimaryText>
      <View style={styles.figures}>
        <Icon name="timer" size={13} color={colors.secondaryText} />
        <PrimaryText token="meta" variant="number" color={colors.secondaryText}>
          {length}
        </PrimaryText>
        <View style={styles.gap} />
        <Icon name="wallet" size={13} color={colors.secondaryText} />
        <PrimaryText token="meta" variant="number" color={colors.secondaryText}>
          {amount}
        </PrimaryText>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  words: {flexShrink: 1, gap: 1},
  figures: {flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4},
  gap: {width: 6},
});
