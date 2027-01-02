import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import type {Together} from '../../../domain/goTogether';
import type {MonthFigures} from '../../../domain/monthByMonth';
import {monthsBefore, periodKeyOf} from '../../../domain/period';
import {navigate} from '../../../platform/navigationUtils';
import {Icon} from '../../../ui/atoms/Icons';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {SPACE, gs} from '../../../ui/globalStyles';
import {useFormatAmount} from '../../../ui/hooks/useFormatAmount';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';
import {useToday} from '../../../ui/hooks/useFreshWhileFocused';
import {useMonthStartDay} from '../../../ui/hooks/useMonthStartDay';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import type {LifeTrendsPart} from '../../../ui/lifeTrends';
import {DayBars} from '../../../ui/molecules/DayBars';
import {ListSection} from '../../../ui/molecules/ListSection';
import {OpenRow} from '../../../ui/molecules/OpenRow';
import {SectionHeader} from '../../../ui/molecules/SectionHeader';
import {TwoSides} from './TwoSides';
import {useLifeTrends} from '../hooks/useLifeTrends';

/** One of the figures: how it is said, and how tall its bar is. */
interface Figure {
  key: 'time' | 'phone' | 'habits';
  title: string;
  valueOf: (month: MonthFigures) => number | null;
  say: (value: number) => string;
}

/**
 * Under the money of Trends: the time recorded, the phone and the habits of the same months, and the days
 * that go together. A tap on a month shows its figures in every one of them. Whole years the same way,
 * without the days that go together: those are about a stretch, not about one year against another.
 */
export const LifeTrends: React.FC<LifeTrendsPart> = ({months, span = 'months'}) => {
  const {t} = useTranslation();
  const years = span === 'years';
  const colors = useThemeColors();
  const formatDuration = useFormatDuration();
  const formatAmount = useFormatAmount();
  const read = useLifeTrends(months);
  const today = useToday();
  const monthStartDay = useMonthStartDay();
  const [pickedKey, pick] = useState<string | null>(null);
  if (!read || read.figures.length !== months.length) {
    return null;
  }
  const figures: Figure[] = [
    {key: 'time', title: t('timeReport.total'), valueOf: ({ms}) => ms || null, say: formatDuration},
    {
      key: 'phone',
      title: t('lifeTrends.phone'),
      valueOf: ({phoneMs}) => phoneMs,
      say: formatDuration,
    },
    {
      key: 'habits',
      title: t('review.habitsKept'),
      valueOf: ({kept}) => kept,
      say: share => t('trends.percent', {percent: Math.round(share * 100)}),
    },
  ];
  // One month alone shows no course.
  const known = figures.filter(({valueOf}) => read.figures.filter(month => valueOf(month) !== null).length > 1);
  const picked = Math.max(
    0,
    months.findIndex(({key}) => key === pickedKey) < 0
      ? months.length - 1
      : months.findIndex(({key}) => key === pickedKey),
  );
  const [first] = months;
  const last = months[months.length - 1];
  if (!first || !last) {
    return null;
  }
  const whole = {start: first.period.start, next: last.period.next};
  /** The picked month on the page of the figure whose card was tapped. */
  const open = (figure: Figure['key']): void => {
    const back = monthsBefore(months[picked]?.key ?? last.key, periodKeyOf(today, monthStartDay));
    if (figure === 'time') {
      navigate('TimeDetailScreen', {of: 'all', key: '', length: 'month', back});
    } else {
      navigate('FigureScreen', {figure, length: 'month', back});
    }
  };
  const card = [gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}];
  const measure = ({measure: of}: Together, value: number): string =>
    of === 'money' ? formatAmount(Math.round(value)) : formatDuration(value);
  return (
    <View testID="life-trends">
      {known.length > 0 ? (
        <SectionHeader title={t(years ? 'lifeTrends.yearByYear' : 'lifeTrends.monthByMonth')} />
      ) : null}
      {known.map(({key, title, valueOf, say}) => {
        const saidOf = (index: number): string => {
          const month = read.figures[index];
          const value = month ? valueOf(month) : null;
          return value === null ? t('lifeTrends.notKnown') : say(value);
        };
        return (
          <View key={key} style={card} testID={`life-trends-${key}`}>
            <View style={styles.head}>
              <PrimaryText token="body" weight="semibold" style={gs.flex1}>
                {title}
              </PrimaryText>
              <View style={styles.figure}>
                <PrimaryText token="body" weight="semibold" variant="number">
                  {saidOf(picked)}
                </PrimaryText>
                <PrimaryText token="meta" color={colors.secondaryText}>
                  {months[picked]?.name}
                </PrimaryText>
              </View>
            </View>
            <DayBars
              low
              bars={months.map((month, index) => ({
                key: month.key,
                label: month.label,
                spoken: t('trends.barLabel', {month: month.name, value: saidOf(index)}),
                value: (read.figures[index] && valueOf(read.figures[index])) ?? 0,
              }))}
              selectedKey={months[picked]?.key ?? null}
              onSelect={next => pick(now => (now === next ? null : next))}
            />
            {years ? null : <OpenRow label={t('statDetail.behind')} onPress={() => open(key)} testID={`open-${key}`} />}
          </View>
        );
      })}
      {!years && read.together.length > 0 ? (
        <>
          <SectionHeader title={t('lifeTrends.together')} />
          <ListSection>
            {read.together.map(one => {
              const {mark, daysWith, daysWithout, withIt, without} = one;
              const most = Math.max(withIt, without);
              const sides = [
                {key: 'with' as const, label: t('lifeTrends.daysWith', {count: daysWith}), value: withIt},
                {key: 'without' as const, label: t('lifeTrends.daysWithout', {count: daysWithout}), value: without},
              ];
              const words = t(`lifeTrends.${one.withIt > one.without ? 'more' : 'less'}_${one.measure}`, {
                title: mark.title,
              });
              return (
                <Pressable
                  key={`${mark.of} ${mark.title}`}
                  accessible
                  accessibilityRole="button"
                  accessibilityLabel={[
                    words,
                    ...sides.map(side => t('common.fieldValue', {field: side.label, value: measure(one, side.value)})),
                  ].join('. ')}
                  onPress={() => navigate('TogetherScreen', {mark, measure: one.measure, period: whole})}
                  style={({pressed}) => [styles.pair, pressed && styles.pressed]}>
                  <View style={styles.words}>
                    <PrimaryText token="body" weight="semibold" style={gs.flex1}>
                      {words}
                    </PrimaryText>
                    <Icon name="chevron-right" size={18} color={colors.secondaryText} />
                  </View>
                  <TwoSides sides={sides} most={most} say={value => measure(one, value)} />
                </Pressable>
              );
            })}
          </ListSection>
          <PrimaryText token="meta" color={colors.secondaryText} style={styles.note}>
            {t('lifeTrends.togetherNote')}
          </PrimaryText>
        </>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {padding: SPACE.lg, marginBottom: SPACE.md},
  head: {flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.md, marginBottom: SPACE.md},
  figure: {alignItems: 'flex-end'},
  pair: {padding: SPACE.lg, gap: SPACE.sm},
  words: {flexDirection: 'row', alignItems: 'center', gap: SPACE.sm},
  pressed: {opacity: 0.7},
  note: {marginTop: SPACE.sm, marginHorizontal: SPACE.xs},
});
