import React, {useMemo, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {DayBars} from '../../../ui/molecules/DayBars';
import {HourBars} from '../../../ui/molecules/HourBars';
import {OpenRow} from '../../../ui/molecules/OpenRow';
import {useWhenWords} from '../../../ui/hooks/useWhenWords';
import type {When} from '../../../domain/when';
import {SectionHeader} from '../../../ui/molecules/SectionHeader';
import {useFormatAmount} from '../../../ui/hooks/useFormatAmount';
import {usePreference} from '../../../ui/hooks/usePreference';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {SPACE, gs} from '../../../ui/globalStyles';
import {busiestHours} from '../../../domain/timeReport';
import {formatDisplayDate, getWeekdayNames, getWeekdayShortNames} from '../../../platform/dateFormat';
import {weekStartOffset, weekStartPreference} from '../../../platform/weekStart';

interface WhenPaidProps {
  /** Sunday first; null on a page about one weekday. */
  weekdays: readonly number[] | null;
  /** Null when most of the payments do not say when. */
  hours: readonly number[] | null;
  /** What the days' bars leave out, or stand for. */
  note?: string;
  /** Opens the payments of a weekday or an hour, once it is tapped. */
  onOpen: (when: When) => void;
}

/** On which weekdays the money went, and at what hours. */
export const WhenPaid: React.FC<WhenPaidProps> = ({weekdays, hours, note, onOpen}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatAmount = useFormatAmount();
  const offset = weekStartOffset(usePreference(weekStartPreference));
  const whenWords = useWhenWords();
  const [picked, setPicked] = useState<string | null>(null);
  const [hour, setHour] = useState<number | null>(null);
  const bars = useMemo(() => {
    const names = getWeekdayNames();
    const short = getWeekdayShortNames();
    return (weekdays ?? []).map((_, index) => {
      const weekday = (index + offset) % 7;
      const value = weekdays?.[weekday] ?? 0;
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
  const clock = (value: number): string => formatDisplayDate(new Date(2026, 0, 5, value), 'time');
  const words =
    busiest === null ? '' : t('timeReport.busiest', {from: clock(busiest.from), to: clock((busiest.last + 1) % 24)});
  return (
    <>
      {weekdays ? (
        <>
          <SectionHeader title={t('timeReport.byWeekday')} />
          <View testID="money-weekdays" style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
            <DayBars
              bars={bars}
              selectedKey={picked}
              onSelect={key => setPicked(current => (current === key ? null : key))}
            />
            {chosen ? (
              <OpenRow
                label={whenWords({weekday: Number(chosen.key), hour: null})}
                figure={formatAmount(chosen.value)}
                onPress={() => onOpen({weekday: Number(chosen.key), hour: null})}
                testID="open-weekday"
              />
            ) : null}
            {note ? (
              <PrimaryText token="meta" color={colors.secondaryText} style={gs.mt10}>
                {note}
              </PrimaryText>
            ) : null}
          </View>
        </>
      ) : null}
      {hours && busiest ? (
        <>
          <SectionHeader title={t('timeReport.byHour')} />
          <View testID="money-hours" style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
            <HourBars
              hours={hours}
              busiest={busiest}
              spoken={words}
              picked={hour}
              onPick={next => setHour(current => (current === next ? null : next))}
              spokenOf={one =>
                t('common.fieldValue', {
                  field: whenWords({weekday: null, hour: one}),
                  value: formatAmount(hours[one] ?? 0),
                })
              }
            />
            {hour === null ? null : (
              <OpenRow
                label={whenWords({weekday: null, hour})}
                figure={formatAmount(hours[hour] ?? 0)}
                onPress={() => onOpen({weekday: null, hour})}
                testID="open-hour"
              />
            )}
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
