import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {lastDayOf} from '../../../domain/period';
import type {ReportLength} from '../../../domain/timeReport';
import {formatDisplayDate, formatMonthLabel} from '../../../platform/dateFormat';
import {IconButton} from '../../../ui/atoms/IconButton';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {hexToRgba} from '../../../ui/colorUtils';
import {SPACE, gs} from '../../../ui/globalStyles';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {ChoiceChips} from '../../../ui/molecules/ChoiceChips';
import type {useReportPeriod} from '../hooks/useReportPeriod';

type ReportPeriodHeadProps = Pick<
  ReturnType<typeof useReportPeriod>,
  'length' | 'chooseLength' | 'back' | 'shift' | 'period'
>;

/** Week or month, and which one: the head of the pages of Stats that are about time. */
export const ReportPeriodHead: React.FC<ReportPeriodHeadProps> = ({length, chooseLength, back, shift, period}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const name =
    length === 'month'
      ? formatMonthLabel(period.period)
      : back === 0
        ? t('timeReport.thisWeek')
        : back === 1
          ? t('timeReport.lastWeek')
          : t('time.fromTo', {
              from: formatDisplayDate(period.period.start, 'dayMonth'),
              to: formatDisplayDate(lastDayOf(period.period), 'dayMonth'),
            });
  return (
    <>
      <ChoiceChips<ReportLength>
        choices={[
          {key: 'week', label: t('timeReport.week')},
          {key: 'month', label: t('timeReport.month')},
        ]}
        value={length}
        onChange={chooseLength}
      />
      <View style={styles.period}>
        <IconButton icon="chevron-left" accessibilityLabel={t('timeReport.previous')} onPress={() => shift(-1)} />
        <PrimaryText token="barTitle" accessibilityRole="header" numberOfLines={1} style={gs.flexShrink}>
          {name}
        </PrimaryText>
        <IconButton
          icon="chevron-right"
          accessibilityLabel={back > 0 ? t('timeReport.next') : t('timeReport.nextUnavailable')}
          onPress={back > 0 ? () => shift(1) : () => undefined}
          color={back > 0 ? undefined : hexToRgba(colors.primaryText, 0.38)}
        />
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  period: {flexDirection: 'row', alignItems: 'center', marginLeft: -12, marginVertical: SPACE.xs},
});
