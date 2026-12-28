import React from 'react';
import {useTranslation} from 'react-i18next';
import {Row} from '../../../ui/molecules/Row';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';
import type {Span} from '../../../domain/time';
import {formatDisplayDate} from '../../../platform/dateFormat';

/** A stretch of the day nothing was written down for: a tap says what it was, its two times filled in. */
export const GapRow: React.FC<{gap: Span; onPress: (gap: Span) => void}> = React.memo(({gap, onPress}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatDuration = useFormatDuration();
  const clock = (ms: number): string => formatDisplayDate(new Date(ms), 'time');
  return (
    <Row
      icon="plus"
      title={t('time.gap')}
      titleColor={colors.secondaryText}
      subtitle={t('time.fromTo', {from: clock(gap.start), to: clock(gap.end)})}
      amount={formatDuration(gap.end - gap.start)}
      amountColor={colors.secondaryText}
      accessibilityHint={t('time.gapHint')}
      onPress={() => onPress(gap)}
      chevron={false}
      testID={`gap-${gap.start}`}
    />
  );
});
