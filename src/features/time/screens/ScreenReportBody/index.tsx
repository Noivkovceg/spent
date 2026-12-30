import React, {useCallback, useMemo, useState, type ReactNode} from 'react';
import {ScrollView, StyleSheet, View, type ScrollViewInstance} from 'react-native';
import {useTranslation} from 'react-i18next';
import {Pill} from '../../../../ui/atoms/Pill';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {useBottomBarSpace} from '../../../../ui/context/BottomBarContext';
import {SPACE, TABS_GAP, gs} from '../../../../ui/globalStyles';
import {useFormatDuration} from '../../../../ui/hooks/useFormatDuration';
import {useMonthStartDay} from '../../../../ui/hooks/useMonthStartDay';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {useTimeCategories} from '../../../../ui/hooks/useTimeCategories';
import {DayBars} from '../../../../ui/molecules/DayBars';
import {HeroCard} from '../../../../ui/molecules/HeroCard';
import {HourBars} from '../../../../ui/molecules/HourBars';
import {ListSection} from '../../../../ui/molecules/ListSection';
import {BackToNow} from '../../../../ui/molecules/BackToNow';
import {ShowAll} from '../../../../ui/molecules/ShowAll';
import {TurnPages} from '../../../../ui/molecules/TurnPages';
import {useTabAgain} from '../../../../ui/hooks/useTabAgain';
import {SectionHeader} from '../../../../ui/molecules/SectionHeader';
import {ShareRow} from '../../../../ui/molecules/ShareRow';
import {shiftIsoDay} from '../../../../domain/dates';
import {periodKeyOf} from '../../../../domain/period';
import {screenPerDay} from '../../../../domain/screenTime';
import {MINUTE_MS} from '../../../../domain/time';
import {busiestHours} from '../../../../domain/timeReport';
import {formatDisplayDate} from '../../../../platform/dateFormat';
import {navigate} from '../../../../platform/navigationUtils';
import {AppTile} from '../../components/AppTile';
import {ReportPeriodHead} from '../../components/ReportPeriodHead';
import {ScreenAccessCard} from '../../components/ScreenAccessCard';
import {useAppIcons} from '../../hooks/useAppIcons';
import {useScreenReport} from '../../hooks/useScreenReport';

/** How many apps show before "Show all". */
const TOP = 8;
/** How many timed things are listed beside the phone. */
const DURING = 5;
/** A month names every fifth day under its bars. */
const NAMED_EVERY = 5;
/** A goal set in a month's last week is for the month to come. */
const GOAL_AHEAD_DAYS = 7;

/** The Stats tab's Phone body: how long the phone was in use, on which days, in which apps, and meanwhile. */
export const ScreenReportBody: React.FC<{renderHeader: (share: ReactNode) => ReactNode}> = ({renderHeader}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const barSpace = useBottomBarSpace();
  const formatDuration = useFormatDuration();
  const categoryOf = useTimeCategories();
  const monthStartDay = useMonthStartDay();
  const {length, chooseLength, back, shift, period, today, allowed, ask, read} = useScreenReport();
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const [allShown, setAllShown] = useState(false);
  const [allDuring, setAllDuring] = useState(false);
  const week = length === 'week';
  const report = read?.report ?? null;
  const picked = read?.days.find(({day}) => day === pickedDay);

  const known = useMemo(() => new Set(read?.days.map(({day}) => day)), [read]);
  const bars = useMemo(
    () =>
      (report?.days ?? []).map(({day, ms}, index) => ({
        key: day,
        label: week
          ? formatDisplayDate(day, 'weekdayShort')
          : index === 0 || (index + 1) % NAMED_EVERY === 0
            ? String(Number(day.slice(8)))
            : '',
        spoken: known.has(day)
          ? t('timeReport.daySpoken', {day: formatDisplayDate(day, 'weekdayLong'), length: formatDuration(ms)})
          : t('screenTime.unknownDay', {day: formatDisplayDate(day, 'weekdayLong')}),
        ms,
      })),
    [report, known, week, t, formatDuration],
  );
  const apps = picked?.apps ?? report?.apps ?? [];
  const shown = allShown ? apps : apps.slice(0, TOP);
  const icons = useAppIcons(shown.map(({app}) => app));
  const longest = apps[0]?.ms ?? 1;

  const change = report === null || report.beforePerDayMs === null ? null : report.perDayMs - report.beforePerDayMs;
  const compared =
    change === null
      ? null
      : Math.abs(change) < MINUTE_MS
        ? t('timeReport.sameAsBefore')
        : change > 0
          ? t(week ? 'screenTime.moreThanBefore' : 'screenTime.moreThanBeforeMonth', {length: formatDuration(change)})
          : t(week ? 'screenTime.lessThanBefore' : 'screenTime.lessThanBeforeMonth', {length: formatDuration(-change)});
  /** Only today is known: it is still going on, so it is no average day. */
  const onlyToday = read !== null && read.days.every(({day}) => day === today);
  /** Days that have been, and the phone had forgotten before Spent first asked. */
  const forgotten = report?.days.some(({day}) => day <= today && !known.has(day)) ?? false;

  const busiest = report ? busiestHours(report.hours) : null;
  const clock = (hour: number): string => formatDisplayDate(new Date(2026, 0, 5, hour), 'time');
  const busiestWords =
    busiest === null ? '' : t('timeReport.busiest', {from: clock(busiest.from), to: clock((busiest.last + 1) % 24)});

  const setGoal = () =>
    navigate('MonthGoalScreen', {
      month: periodKeyOf(shiftIsoDay(today, GOAL_AHEAD_DAYS), monthStartDay),
      kind: 'screen',
      baseline: Math.round((report?.perDayMs ?? 0) / MINUTE_MS),
    });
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

  return (
    <>
      <TurnPages at={period.period.start} of={length} onTurn={turn} canGoForward={back > 0} head={renderHeader(null)}>
        <ScrollView
          ref={again.scroller}
          onScroll={again.onScroll}
          scrollEventThrottle={16}
          testID="screen-report-scroll"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scroll, {paddingBottom: barSpace + SPACE.xl}]}>
          {allowed === false && read ? <ScreenAccessCard lost={read.ever} onOpen={ask} /> : null}
          {allowed || read?.ever ? (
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
          ) : null}

          {report && read && read.days.length > 0 ? (
            <>
              <HeroCard
                testID="screen-report-total"
                label={onlyToday ? t('screenTime.soFar') : t('screenTime.perDay')}
                figure={formatDuration(report.perDayMs)}
                note={
                  report.unlocksPerDay > 0
                    ? t(onlyToday ? 'screenTime.unlocksToday' : 'screenTime.unlocks', {count: report.unlocksPerDay})
                    : undefined
                }>
                {compared ? (
                  <PrimaryText token="meta" color={colors.onHeroQuiet}>
                    {compared}
                  </PrimaryText>
                ) : null}
              </HeroCard>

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
              {forgotten ? (
                <PrimaryText token="meta" color={colors.secondaryText} style={styles.under}>
                  {t('screenTime.shortMemory')}
                </PrimaryText>
              ) : null}

              <ListSection title={picked ? t('screenTime.byAppThatDay') : t('screenTime.byApp')}>
                {shown.map((app, index) => {
                  const perDayMs = picked ? null : screenPerDay(read.days, app.name, today);
                  return (
                    <ShareRow
                      key={app.app}
                      index={index}
                      tile={<AppTile icon={icons.get(app.app)} />}
                      color={colors.accent}
                      title={app.name}
                      figure={formatDuration(app.ms)}
                      note={t('screenTime.opens', {count: app.opens})}
                      noteEnd={
                        perDayMs === null || onlyToday
                          ? undefined
                          : t('timeReport.perDay', {length: formatDuration(perDayMs)})
                      }
                      share={app.ms / longest}
                    />
                  );
                })}
              </ListSection>
              <View style={styles.actions}>
                {apps.length > TOP ? (
                  <Pill
                    tone="quiet"
                    label={allShown ? t('timeReport.showFewer') : t('timeReport.showAll', {total: apps.length})}
                    onPress={() => setAllShown(all => !all)}
                  />
                ) : null}
                <Pill tone="quiet" icon="target" label={t('screenTime.setGoal')} onPress={setGoal} />
              </View>

              {report.during.length > 0 ? (
                <>
                  <ListSection title={t('screenTime.during')}>
                    {(allDuring ? report.during : report.during.slice(0, DURING)).map((during, index) => {
                      const category = categoryOf(during.categoryId);
                      return (
                        <ShareRow
                          key={during.title}
                          index={index}
                          icon={category?.icon || undefined}
                          color={category?.color || colors.secondaryText}
                          title={during.title}
                          figure={formatDuration(during.ms)}
                          note={t('screenTime.duringOf', {length: formatDuration(during.ofMs)})}
                          share={during.ofMs > 0 ? during.ms / during.ofMs : 0}
                        />
                      );
                    })}
                  </ListSection>
                  <ShowAll
                    total={report.during.length}
                    few={DURING}
                    all={allDuring}
                    onToggle={() => setAllDuring(all => !all)}
                  />
                </>
              ) : null}

              <SectionHeader title={t('timeReport.byHour')} />
              <View style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
                <HourBars hours={report.hours} busiest={busiest} spoken={busiestWords} />
                <PrimaryText token="meta" color={colors.secondaryText} style={gs.mt10}>
                  {busiestWords}
                </PrimaryText>
              </View>
            </>
          ) : read && (allowed || read.ever) ? (
            <View style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
              <PrimaryText token="body" weight="medium">
                {t('screenTime.nothing')}
              </PrimaryText>
              <PrimaryText token="meta" color={colors.secondaryText} style={gs.mt5}>
                {t('screenTime.shortMemory')}
              </PrimaryText>
            </View>
          ) : null}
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
  actions: {flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.sm, marginTop: SPACE.sm},
});
