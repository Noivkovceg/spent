import React, {useMemo, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {DayBars} from '../../../ui/molecules/DayBars';
import {HourBars} from '../../../ui/molecules/HourBars';
import {SectionHeader} from '../../../ui/molecules/SectionHeader';
import {useFormatAmount} from '../../../ui/hooks/useFormatAmount';
import {usePreference} from '../../../ui/hooks/usePreference';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {SPACE, gs} from '../../../ui/globalStyles';
import {busiestHours} from '../../../domain/timeReport';
import {formatDisplayDate, getWeekdayNames, getWeekdayShortNames} from '../../../platform/dateFormat';
import {weekStartOffset, weekStartPreference} from '../../../platform/weekStart';

interface WhenPaidProps {
  /** Sunday first. */
  weekdays: readonly number[];
  /** Null when most of the payments do not say when. */
  hours: readonly number[] | null;
  /** What the days' bars leave out, or stand for. */
  note?: string;
}

/** On which weekdays the money went, and at what hours. */
export const WhenPaid: React.FC<WhenPaidProps> = ({weekdays, hours, note}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatAmount = useFormatAmount();
  const offset = weekStartOffset(usePreference(weekStartPreference));
  const [picked, setPicked] = useState<string | null>(null);
  const bars = useMemo(() => {
    const names = getWeekdayNames();
    const short = getWeekdayShortNames();
    return weekdays.map((_, index) => {
      const weekday = (index + offset) % 7;
      const value = weekdays[weekday] ?? 0;
      return {
        key: String(weekday),
        label: short[weekday] ?? '',
        spoken: t('common.fieldValue', {field: names[weekday] ?? '', value: formatAmount(value)}),
        value,
      };
    });
  }, [weekdays, offset, t, formatAmount]);
  const chosen = bars.find(({key}) => key === picked);
  const busiest = hours ? busiestHours(hours) : null;
  const clock = (hour: number): string => formatDisplayDate(new Date(2026, 0, 5, hour), 'time');
  const words =
    busiest === null ? '' : t('timeReport.busiest', {from: clock(busiest.from), to: clock((busiest.last + 1) % 24)});
  return (
    <>
      <SectionHeader title={t('timeReport.byWeekday')} trailing={chosen ? formatAmount(chosen.value) : undefined} />
      <View testID="money-weekdays" style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
        <DayBars
          bars={bars}
          selectedKey={picked}
          onSelect={key => setPicked(current => (current === key ? null : key))}
        />
        {note ? (
          <PrimaryText token="meta" color={colors.secondaryText} style={gs.mt10}>
            {note}
          </PrimaryText>
        ) : null}
      </View>
      {hours && busiest ? (
        <>
          <SectionHeader title={t('timeReport.byHour')} />
          <View testID="money-hours" style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
            <HourBars hours={hours} busiest={busiest} spoken={words} />
            <PrimaryText token="meta" color={colors.secondaryText} style={gs.mt10}>
              {words}
            </PrimaryText>
          </View>
        </>
      ) : null}
    </>
  );
};

const styles = StyleSheet.create({card: {padding: SPACE.lg}});
