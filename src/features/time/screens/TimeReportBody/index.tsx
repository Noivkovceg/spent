import React, {useMemo, useState, type ReactNode} from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {IconButton} from '../../../../ui/atoms/IconButton';
import {Pill} from '../../../../ui/atoms/Pill';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {ChoiceChips} from '../../../../ui/molecules/ChoiceChips';
import {HeroCard} from '../../../../ui/molecules/HeroCard';
import {ListSection} from '../../../../ui/molecules/ListSection';
import {Row} from '../../../../ui/molecules/Row';
import {SectionHeader} from '../../../../ui/molecules/SectionHeader';
import {useBottomBarSpace} from '../../../../ui/context/BottomBarContext';
import {hexToRgba} from '../../../../ui/colorUtils';
import {useFormatAmount} from '../../../../ui/hooks/useFormatAmount';
import {useFormatDuration} from '../../../../ui/hooks/useFormatDuration';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {SPACE, TABS_GAP, gs} from '../../../../ui/globalStyles';
import {MINUTE_MS} from '../../../../domain/time';
import {busiestHours, type ReportLength} from '../../../../domain/timeReport';
import {lastDayOf, type Period} from '../../../../domain/period';
import type {IsoDay} from '../../../../domain/types';
import {formatDisplayDate, formatMonthLabel} from '../../../../platform/dateFormat';
import {navigate} from '../../../../platform/navigationUtils';
import {DayBars} from '../../../../ui/molecules/DayBars';
import {HourBars} from '../../../../ui/molecules/HourBars';
import {ShareRow} from '../../../../ui/molecules/ShareRow';
import {useTimeCategories} from '../../../../ui/hooks/useTimeCategories';
import {useTimeReport} from '../../hooks/useTimeReport';

/** How many activities show before "Show all". */
const TOP = 6;
/** A month names every fifth day under its bars. */
const NAMED_EVERY = 5;

interface TimeReportBodyProps {
  renderHeader: (share: ReactNode) => ReactNode;
  /** Other features' parts of this page, handed over because no feature imports another. */
  parts?: Record<'blocks' | 'goals', React.ComponentType<{period: Period}>>;
  /** A week to open, asked for by another page (useTimeReport). */
  asked?: {week: IsoDay};
}

/** The Stats tab's Time body: how much, on which days, on what, at which hours, and what it cost. */
export const TimeReportBody: React.FC<TimeReportBodyProps> = ({renderHeader, parts, asked}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const barSpace = useBottomBarSpace();
  const formatDuration = useFormatDuration();
  const formatAmount = useFormatAmount();
  const categoryOf = useTimeCategories();
  const {length, chooseLength, back, shift, period, report} = useTimeReport(asked);
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const [allShown, setAllShown] = useState(false);
  const week = length === 'week';

  const name = week
    ? back === 0
      ? t('timeReport.thisWeek')
      : back === 1
        ? t('timeReport.lastWeek')
        : t('time.fromTo', {
            from: formatDisplayDate(period.period.start, 'dayMonth'),
            to: formatDisplayDate(lastDayOf(period.period), 'dayMonth'),
          })
    : formatMonthLabel(period.period);

  const bars = useMemo(
    () =>
      (report?.days ?? []).map(({day, ms}, index) => ({
        key: day,
        label: week
          ? formatDisplayDate(day, 'weekdayShort')
          : index === 0 || (index + 1) % NAMED_EVERY === 0
            ? String(Number(day.slice(8)))
            : '',
        spoken: t('timeReport.daySpoken', {day: formatDisplayDate(day, 'weekdayLong'), length: formatDuration(ms)}),
        ms,
      })),
    [report, week, t, formatDuration],
  );
  const picked = report?.days.find(({day}) => day === pickedDay);

  const change = report?.changeMs ?? null;
  const compared =
    change === null
      ? undefined
      : Math.abs(change) < MINUTE_MS
        ? t('timeReport.sameAsBefore')
        : change > 0
          ? t(week ? 'timeReport.moreThanBefore' : 'timeReport.moreThanBeforeMonth', {length: formatDuration(change)})
          : t(week ? 'timeReport.lessThanBefore' : 'timeReport.lessThanBeforeMonth', {length: formatDuration(-change)});

  const busiest = report ? busiestHours(report.hours) : null;
  const clock = (hour: number): string => formatDisplayDate(new Date(2026, 0, 5, hour), 'time');
  const busiestWords =
    busiest === null ? '' : t('timeReport.busiest', {from: clock(busiest.from), to: clock((busiest.last + 1) % 24)});
  const longest = report?.categories[0]?.ms ?? 1;
  const activities = report?.activities ?? [];

  return (
    <>
      {renderHeader(null)}
      <ScrollView
        testID="time-report-scroll"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, {paddingBottom: barSpace + SPACE.xl}]}>
        <ChoiceChips<ReportLength>
          choices={[
            {key: 'week', label: t('timeReport.week')},
            {key: 'month', label: t('timeReport.month')},
          ]}
          value={length}
          onChange={next => {
            setPickedDay(null);
            chooseLength(next);
          }}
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

        <HeroCard
          testID="time-report-total"
          label={t('timeReport.total')}
          figure={formatDuration(report?.totalMs ?? 0)}
          note={
            report && report.totalMs > 0 ? t('timeReport.perDay', {length: formatDuration(report.perDayMs)}) : undefined
          }>
          {compared ? (
            <PrimaryText token="meta" color={colors.onHeroQuiet}>
              {compared}
            </PrimaryText>
          ) : null}
        </HeroCard>

        {report && report.totalMs === 0 ? (
          <View style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
            <PrimaryText token="body" weight="medium">
              {t('timeReport.emptyTitle')}
            </PrimaryText>
            <PrimaryText token="meta" color={colors.secondaryText} style={gs.mt5}>
              {t('timeReport.emptyBody')}
            </PrimaryText>
          </View>
        ) : null}

        {parts ? <parts.goals period={period.period} /> : null}
        {report && report.totalMs > 0 ? (
          <>
            <SectionHeader
              title={picked ? formatDisplayDate(picked.day, 'weekdayDayMonth') : t('timeReport.byDay')}
              trailing={picked ? formatDuration(picked.ms) : undefined}
            />
            <View style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
              <DayBars
                bars={bars}
                selectedKey={picked?.day ?? null}
                onSelect={key => setPickedDay(current => (current === key ? null : key))}
              />
            </View>

            <ListSection title={t('timeReport.byCategory')}>
              {report.categories.map((total, index) => {
                const category = categoryOf(total.key || null);
                return (
                  <ShareRow
                    key={total.key || 'none'}
                    index={index}
                    icon={category?.icon || undefined}
                    color={category?.color || colors.secondaryText}
                    title={category?.name ?? t('timeReport.noCategory')}
                    figure={formatDuration(total.ms)}
                    note={
                      total.beforeMs > 0
                        ? t('timeReport.wasBefore', {length: formatDuration(total.beforeMs)})
                        : undefined
                    }
                    noteEnd={total.spent > 0 ? t('time.spentDuring', {amount: formatAmount(total.spent)}) : undefined}
                    share={total.ms / longest}
                    onPress={() => navigate('TimeDetailScreen', {of: 'category', key: total.key, length, back})}
                  />
                );
              })}
            </ListSection>
            {report.doubledMs >= MINUTE_MS ? (
              <PrimaryText token="meta" color={colors.secondaryText} style={styles.under}>
                {t('timeReport.atOnce', {
                  sum: formatDuration(report.totalMs + report.doubledMs),
                  length: formatDuration(report.doubledMs),
                })}
              </PrimaryText>
            ) : null}

            <ListSection title={t('timeReport.byActivity')}>
              {(allShown ? activities : activities.slice(0, TOP)).map(activity => {
                const category = categoryOf(activity.categoryId);
                return (
                  <Row
                    key={activity.key || 'unnamed'}
                    icon={category ? undefined : 'timer'}
                    dynamicIcon={category?.icon || undefined}
                    tint={category?.color}
                    title={activity.title || t('time.noName')}
                    subtitle={[
                      t('timeReport.times', {count: activity.count}),
                      ...(activity.count > 1
                        ? [t('timeReport.average', {length: formatDuration(activity.ms / activity.count)})]
                        : []),
                    ].join(' · ')}
                    amount={formatDuration(activity.ms)}
                    amountNote={
                      activity.spent > 0 ? t('time.spentDuring', {amount: formatAmount(activity.spent)}) : undefined
                    }
                    onPress={() =>
                      navigate('TimeDetailScreen', {
                        of: 'activity',
                        key: activity.key,
                        title: activity.title,
                        length,
                        back,
                      })
                    }
                  />
                );
              })}
            </ListSection>
            {activities.length > TOP ? (
              <View style={styles.more}>
                <Pill
                  tone="quiet"
                  label={allShown ? t('timeReport.showFewer') : t('timeReport.showAll', {total: activities.length})}
                  onPress={() => setAllShown(shown => !shown)}
                />
              </View>
            ) : null}

            <SectionHeader title={t('timeReport.byHour')} />
            <View style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
              <HourBars hours={report.hours} busiest={busiest} spoken={busiestWords} />
              <PrimaryText token="meta" color={colors.secondaryText} style={gs.mt10}>
                {busiestWords}
              </PrimaryText>
            </View>

            {report.spent > 0 ? (
              <ListSection title={t('timeReport.paidDuring')}>
                <Row icon="wallet" title={t('timeReport.paidTotal', {amount: formatAmount(report.spent)})} />
              </ListSection>
            ) : null}
          </>
        ) : null}
        {parts ? <parts.blocks period={period.period} /> : null}
      </ScrollView>
    </>
  );
};

const styles = StyleSheet.create({
  scroll: {paddingTop: TABS_GAP},
  period: {flexDirection: 'row', alignItems: 'center', marginLeft: -12, marginVertical: SPACE.xs},
  card: {padding: SPACE.lg},
  under: {marginTop: SPACE.sm, marginHorizontal: SPACE.lg},
  more: {alignItems: 'flex-start', marginTop: SPACE.sm},
});
