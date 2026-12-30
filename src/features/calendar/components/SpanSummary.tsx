import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {Icon} from '../../../ui/atoms/Icons';
import type {IconName} from '../../../ui/atoms/IconRegistry';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {SPACE} from '../../../ui/globalStyles';
import {useFormatAmount} from '../../../ui/hooks/useFormatAmount';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';

const Figure: React.FC<{icon: IconName; words: string}> = ({icon, words}) => {
  const colors = useThemeColors();
  return (
    <View style={styles.figure}>
      <Icon name={icon} size={13} color={colors.secondaryText} />
      <PrimaryText token="meta" variant="number" color={colors.secondaryText}>
        {words}
      </PrimaryText>
    </View>
  );
};

interface SpanSummaryProps {
  title: string;
  ms: number;
  spent: number;
  /** How long the phone was in use; null leaves it out. */
  phoneMs: number | null;
}

/** Which days they are; its words are said with the figures under it. */
export const SpanTitle: React.FC<{title: string}> = ({title}) => (
  <View importantForAccessibility="no-hide-descendants" style={styles.title}>
    <PrimaryText token="meta" weight="semibold">
      {title}
    </PrimaryText>
  </View>
);

/** What the days shown came to: how long was timed, what was spent, and how long the phone was in use. */
export const SpanFigures: React.FC<SpanSummaryProps> = ({title, ms, spent, phoneMs}) => {
  const {t} = useTranslation();
  const formatDuration = useFormatDuration();
  const length = formatDuration(ms);
  const phone = phoneMs === null ? null : formatDuration(phoneMs);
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
        ...(phone === null ? [] : [t('screenTime.phoneSpoken', {length: phone})]),
      ].join(', ')}
      testID="span-summary"
      style={styles.figures}>
      <Figure icon="timer" words={length} />
      <Figure icon="wallet" words={amount} />
      {phone === null ? null : <Figure icon="smartphone" words={phone} />}
    </View>
  );
};

const styles = StyleSheet.create({
  title: {flexShrink: 1},
  figures: {flexDirection: 'row', flexWrap: 'wrap', columnGap: SPACE.md},
  figure: {flexDirection: 'row', alignItems: 'center', gap: 4},
});
