import React, {useCallback, useMemo, useState, type ReactNode} from 'react';
import {ScrollView, StyleSheet, View, type ScrollViewInstance} from 'react-native';
import {useTranslation} from 'react-i18next';
import {Pill} from '../../../../ui/atoms/Pill';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {HeroCard} from '../../../../ui/molecules/HeroCard';
import {ListSection} from '../../../../ui/molecules/ListSection';
import {BackToNow} from '../../../../ui/molecules/BackToNow';
import {TurnPages} from '../../../../ui/molecules/TurnPages';
import {useTabAgain} from '../../../../ui/hooks/useTabAgain';
import {Row} from '../../../../ui/molecules/Row';
import {SectionHeader} from '../../../../ui/molecules/SectionHeader';
import {useBottomBarSpace} from '../../../../ui/context/BottomBarContext';
import {useFormatAmount} from '../../../../ui/hooks/useFormatAmount';
import {useFormatDuration} from '../../../../ui/hooks/useFormatDuration';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {SPACE, TABS_GAP, gs} from '../../../../ui/globalStyles';
import {MINUTE_MS} from '../../../../domain/time';
import {busiestHours} from '../../../../domain/timeReport';
import {appsDuring} from '../../../../domain/appUse';
import type {Figure} from '../../../../domain/figures';
import {whenKey, type When} from '../../../../domain/when';
import {useWhenWords} from '../../../../ui/hooks/useWhenWords';
import {OpenRow} from '../../../../ui/molecules/OpenRow';
import {periodKeyOf, type Period} from '../../../../domain/period';
import type {IsoDay} from '../../../../domain/types';
import {formatDisplayDate, getWeekdayShortNames} from '../../../../platform/dateFormat';
import {navigate} from '../../../../platform/navigationUtils';
import {DayBars} from '../../../../ui/molecules/DayBars';
import {AppsToggle} from '../../../../ui/molecules/AppsToggle';
import {NumberTiles} from '../../../../ui/molecules/NumberTiles';
import {WeekHours} from '../../../../ui/molecules/WeekHours';
import type {InShortPart} from '../../../../ui/inShort';
import {useAppUse} from '../../../../ui/hooks/useAppUse';
import {useScreenDays} from '../../../../ui/hooks/useScreenDays';
import {AppsDuringList} from '../../components/AppsDuringList';
import {HourBars} from '../../../../ui/molecules/HourBars';
import {ShareRow} from '../../../../ui/molecules/ShareRow';
import {useTimeCategories} from '../../../../ui/hooks/useTimeCategories';
import {ReportPeriodHead} from '../../components/ReportPeriodHead';
import {useTimeReport} from '../../hooks/useTimeReport';

/** How many activities show before "Show all". */
const TOP = 6;
/** A month names every fifth day under its bars. */
const NAMED_EVERY = 5;

interface TimeReportBodyProps {
  renderHeader: (share: ReactNode) => ReactNode;
  /** Other features' parts of this page, handed over because no feature imports another. */
  parts?: Record<'blocks' | 'goals', React.ComponentType<{period: Period}>> & {
    inShort: React.ComponentType<InShortPart>;
  };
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
  const {length, chooseLength, back, shift, period, report, entries, weekOffset, monthStartDay} = useTimeReport(asked);
  const appUse = useAppUse();
  const phoneDays = useScreenDays(period.period, appUse.possible && appUse.shown);
  const during = useMemo(
    () => (entries ? appsDuring([...phoneDays.values()], entries, Date.now()) : []),
    [phoneDays, entries],
  );
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const [allShown, setAllShown] = useState(false);
  const week = length === 'week';
  const turn = useCallback(
    (delta: -1 | 1) => {
      setPickedDay(null);
      shift(delta);
    },
    [shift],
  );
  const goNow = useCallback(() => {
    setPickedDay(null);
    chooseLength(length);
  }, [chooseLength, length]);
  const again = useTabAgain<ScrollViewInstance>(goNow);

  const bars = useMemo(
    () =>
      (report?.days ?? []).map(({day, ms, parts: made}, index) => ({
        key: day,
        label: week
          ? formatDisplayDate(day, 'weekdayShort')
          : index === 0 || (index + 1) % NAMED_EVERY === 0
            ? String(Number(day.slice(8)))
            : '',
        spoken: t('timeReport.daySpoken', {day: formatDisplayDate(day, 'weekdayLong'), length: formatDuration(ms)}),
        value: ms,
        parts: made.map(({key, ms: value}) => ({
          key,
          color: categoryOf(key || null)?.color ?? colors.secondaryText,
          value,
        })),
      })),
    [report, week, t, formatDuration, categoryOf, colors.secondaryText],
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
  const weekHours = useMemo(() => {
    const names = getWeekdayShortNames();
    return Array.from({length: 7}, (_, index) => (index + weekOffset) % 7).map(weekday => ({
      key: String(weekday),
      label: names[weekday] ?? '',
      hours: report?.weekHours[weekday] ?? [],
    }));
  }, [report, weekOffset]);
  const [pickedHour, setPickedHour] = useState<number | null>(null);
  const [square, setSquare] = useState<{key: string; hour: number} | null>(null);
  const whenWords = useWhenWords();
  const openWhen = (when: When): void =>
    navigate('TimeDetailScreen', {of: 'all', key: '', length, back, when: whenKey(when)});
  const openFigure = (figure: Figure): void => navigate('FigureScreen', {figure, length, back});
  const longest = report?.categories[0]?.ms ?? 1;
  const activities = report?.activities ?? [];

  return (
    <>
      <TurnPages at={period.period.start} of={length} onTurn={turn} canGoForward={back > 0} head={renderHeader(null)}>
        <ScrollView
          ref={again.scroller}
          onScroll={again.onScroll}
          scrollEventThrottle={16}
          testID="time-report-scroll"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scroll, {paddingBottom: barSpace + SPACE.xl}]}>
          <ReportPeriodHead
            length={length}
            chooseLength={next => {
              setPickedDay(null);
              chooseLength(next);
            }}
            back={back}
            shift={turn}
            period={period}
          />

          <HeroCard
            testID="time-report-total"
            onPress={() => navigate('TimeDetailScreen', {of: 'all', key: '', length, back})}
            label={t('timeReport.total')}
            figure={formatDuration(report?.totalMs ?? 0)}
            note={
              report && report.totalMs > 0
                ? t('timeReport.perDay', {length: formatDuration(report.perDayMs)})
                : undefined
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

          {report && report.totalMs > 0 ? (
            <NumberTiles
              testID="time-tiles"
              tiles={[
                {label: t('timeReport.started'), figure: String(report.count), onPress: () => openFigure('started')},
                {
                  label: t('timeReport.longest'),
                  figure: formatDuration(report.longestMs),
                  onPress: () => openFigure('longest'),
                },
                {
                  label: t('timeReport.daysWith'),
                  figure: String(report.days.filter(({ms}) => ms >= MINUTE_MS).length),
                  onPress: () => openFigure('daysWith'),
                },
              ]}
            />
          ) : null}
          {parts ? (
            <parts.inShort
              area="time"
              period={period.period}
              yearMonth={week ? undefined : periodKeyOf(period.period.start, monthStartDay)}
            />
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
                {picked ? (
                  <OpenRow
                    label={t('statDetail.seeDay', {day: formatDisplayDate(picked.day, 'weekdayDayMonth')})}
                    onPress={() => navigate('TabStack', {screen: 'CalendarScreen', params: {day: picked.day}})}
                    testID="open-day"
                  />
                ) : null}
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

              {appUse.possible ? (
                <>
                  <View style={styles.apps}>
                    <SectionHeader title={t('screenTime.duringTimed')} style={gs.flex1} />
                    <AppsToggle use={appUse} />
                  </View>
                  {!appUse.shown ? null : during.length > 0 ? (
                    <AppsDuringList
                      during={during}
                      onOpen={({key, title}) =>
                        navigate('TimeDetailScreen', {of: 'activity', key, title, length, back})
                      }
                    />
                  ) : (
                    <PrimaryText token="meta" color={colors.secondaryText}>
                      {t('screenTime.nothing')}
                    </PrimaryText>
                  )}
                </>
              ) : null}

              <SectionHeader title={t('timeReport.byHour')} />
              <View style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
                <HourBars
                  hours={report.hours}
                  busiest={busiest}
                  spoken={busiestWords}
                  picked={pickedHour}
                  onPick={next => setPickedHour(current => (current === next ? null : next))}
                  spokenOf={one =>
                    t('timeReport.daySpoken', {
                      day: whenWords({weekday: null, hour: one}),
                      length: formatDuration(report.hours[one] ?? 0),
                    })
                  }
                />
                {pickedHour === null ? null : (
                  <OpenRow
                    label={whenWords({weekday: null, hour: pickedHour})}
                    figure={formatDuration(report.hours[pickedHour] ?? 0)}
                    onPress={() => openWhen({weekday: null, hour: pickedHour})}
                    testID="open-hour"
                  />
                )}
                <PrimaryText token="meta" color={colors.secondaryText} style={gs.mt10}>
                  {busiestWords}
                </PrimaryText>
                <View style={styles.weekHours}>
                  <WeekHours
                    rows={weekHours}
                    spoken={t('timeReport.weekHours')}
                    picked={square}
                    onPick={next =>
                      setSquare(current => (current?.key === next.key && current.hour === next.hour ? null : next))
                    }
                  />
                  {square ? (
                    <OpenRow
                      label={whenWords({weekday: Number(square.key), hour: square.hour})}
                      figure={formatDuration(report.weekHours[Number(square.key)]?.[square.hour] ?? 0)}
                      onPress={() => openWhen({weekday: Number(square.key), hour: square.hour})}
                      testID="open-square"
                    />
                  ) : null}
                </View>
              </View>

              {report.spent > 0 ? (
                <ListSection title={t('timeReport.paidDuring')}>
                  <Row
                    icon="wallet"
                    title={t('timeReport.paidTotal', {amount: formatAmount(report.spent)})}
                    onPress={() =>
                      navigate('MoneyDetailScreen', {
                        of: 'during',
                        key: '*',
                        yearMonth: periodKeyOf(period.period.start, monthStartDay),
                      })
                    }
                    testID="open-paid"
                  />
                </ListSection>
              ) : null}
            </>
          ) : null}
          {parts ? <parts.blocks period={period.period} /> : null}
        </ScrollView>
      </TurnPages>
      <BackToNow away={back > 0} label={t(week ? 'timeReport.thisWeek' : 'common.thisMonth')} onPress={goNow} />
    </>
  );
};

const styles = StyleSheet.create({
  scroll: {paddingTop: TABS_GAP},
  card: {padding: SPACE.lg},
  under: {marginTop: SPACE.sm, marginHorizontal: SPACE.lg},
  apps: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.sm,
    marginTop: SPACE.sm,
  },
  weekHours: {marginTop: SPACE.lg},
  more: {alignItems: 'flex-start', marginTop: SPACE.sm},
});
