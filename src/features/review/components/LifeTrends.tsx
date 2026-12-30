import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import type {Together} from '../../../domain/goTogether';
import type {MonthFigures} from '../../../domain/monthByMonth';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {SPACE, gs} from '../../../ui/globalStyles';
import {useFormatAmount} from '../../../ui/hooks/useFormatAmount';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import type {LifeTrendsPart} from '../../../ui/lifeTrends';
import {DayBars} from '../../../ui/molecules/DayBars';
import {ListSection} from '../../../ui/molecules/ListSection';
import {SectionHeader} from '../../../ui/molecules/SectionHeader';
import {useLifeTrends} from '../hooks/useLifeTrends';

/** One of the figures: how it is said, and how tall its bar is. */
interface Figure {
  key: string;
  title: string;
  valueOf: (month: MonthFigures) => number | null;
  say: (value: number) => string;
}

/**
 * Under the money of Trends: the time recorded, the phone and the habits of the same months, and the days
 * that go together. A tap on a month shows its figures in every one of them.
 */
export const LifeTrends: React.FC<LifeTrendsPart> = ({months}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatDuration = useFormatDuration();
  const formatAmount = useFormatAmount();
  const read = useLifeTrends(months);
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
  const card = [gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}];
  const measure = ({measure: of}: Together, value: number): string =>
    of === 'money' ? formatAmount(Math.round(value)) : formatDuration(value);
  return (
    <View testID="life-trends">
      {known.length > 0 ? <SectionHeader title={t('lifeTrends.monthByMonth')} /> : null}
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
          </View>
        );
      })}
      {read.together.length > 0 ? (
        <>
          <SectionHeader title={t('lifeTrends.together')} />
          <ListSection>
            {read.together.map(one => {
              const {mark, daysWith, daysWithout, withIt, without} = one;
              const most = Math.max(withIt, without);
              const sides = [
                {key: 'with', label: t('lifeTrends.daysWith', {count: daysWith}), value: withIt},
                {key: 'without', label: t('lifeTrends.daysWithout', {count: daysWithout}), value: without},
              ];
              const words = t(`lifeTrends.${one.withIt > one.without ? 'more' : 'less'}_${one.measure}`, {
                title: mark.title,
              });
              return (
                <View
                  key={`${mark.of} ${mark.title}`}
                  accessible
                  accessibilityLabel={[
                    words,
                    ...sides.map(side => t('common.fieldValue', {field: side.label, value: measure(one, side.value)})),
                  ].join('. ')}
                  style={styles.pair}>
                  <PrimaryText token="body" weight="semibold">
                    {words}
                  </PrimaryText>
                  {sides.map(({key, label, value}) => (
                    <View key={key} style={styles.side}>
                      <PrimaryText token="meta" color={colors.secondaryText} style={styles.sideName}>
                        {label}
                      </PrimaryText>
                      <View style={[styles.track, {backgroundColor: colors.controlFill}]}>
                        <View
                          style={[
                            styles.fill,
                            {
                              width: `${Math.round((value / most) * 100)}%`,
                              backgroundColor: key === 'with' ? colors.accent : colors.heat2,
                            },
                          ]}
                        />
                      </View>
                      <PrimaryText token="meta" weight="semibold" variant="number" style={styles.sideFigure}>
                        {measure(one, value)}
                      </PrimaryText>
                    </View>
                  ))}
                </View>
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
  side: {flexDirection: 'row', alignItems: 'center', gap: SPACE.md},
  sideName: {width: 104},
  track: {flex: 1, height: 8, borderRadius: 4, overflow: 'hidden'},
  fill: {height: 8, borderRadius: 4},
  sideFigure: {minWidth: 72, textAlign: 'right'},
  note: {marginTop: SPACE.sm, marginHorizontal: SPACE.xs},
});
