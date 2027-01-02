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
import {DayBars} from '../../../../ui/molecules/DayBars';
import {HeroCard} from '../../../../ui/molecules/HeroCard';
import {HourBars} from '../../../../ui/molecules/HourBars';
import {ListSection} from '../../../../ui/molecules/ListSection';
import {BackToNow} from '../../../../ui/molecules/BackToNow';
import {NumberTiles} from '../../../../ui/molecules/NumberTiles';
import type {InShortPart} from '../../../../ui/inShort';
import {TurnPages} from '../../../../ui/molecules/TurnPages';
import {useTabAgain} from '../../../../ui/hooks/useTabAgain';
import {SectionHeader} from '../../../../ui/molecules/SectionHeader';
import {ShareRow} from '../../../../ui/molecules/ShareRow';
import {gatherByKind, type AppKind} from '../../../../domain/appKinds';
import {shiftIsoDay} from '../../../../domain/dates';
import type {Figure} from '../../../../domain/figures';
import {whenKey} from '../../../../domain/when';
import {useWhenWords} from '../../../../ui/hooks/useWhenWords';
import {OpenRow} from '../../../../ui/molecules/OpenRow';
import {periodKeyOf} from '../../../../domain/period';
import {screenPerDay} from '../../../../domain/screenTime';
import {MINUTE_MS} from '../../../../domain/time';
import {busiestHours} from '../../../../domain/timeReport';
import {formatDisplayDate} from '../../../../platform/dateFormat';
import {navigate} from '../../../../platform/navigationUtils';
import {AppsDuringList} from '../../components/AppsDuringList';
import {APP_KIND_LOOKS} from '../../appKindLooks';
import {AppTile} from '../../components/AppTile';
import {ReportPeriodHead} from '../../components/ReportPeriodHead';
import {ScreenAccessCard} from '../../components/ScreenAccessCard';
import {useAppIcons} from '../../../../ui/hooks/useAppIcons';
import {useAppKinds} from '../../hooks/useAppKinds';
import {useScreenReport} from '../../hooks/useScreenReport';

/** How many apps show before "Show all". */
const TOP = 8;
/** How many apps a kind names. */
const NAMED_OF_KIND = 3;
/** A month names every fifth day under its bars. */
const NAMED_EVERY = 5;
/** A goal set in a month's last week is for the month to come. */
const GOAL_AHEAD_DAYS = 7;

interface ScreenReportBodyProps {
  renderHeader: (share: ReactNode) => ReactNode;
  /** The review feature's sentences, handed over because no feature imports another. */
  inShort?: React.ComponentType<InShortPart>;
}

/** The Stats tab's Phone body: how long the phone was in use, on which days, in which apps, and meanwhile. */
export const ScreenReportBody: React.FC<ScreenReportBodyProps> = ({renderHeader, inShort: InShort}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const barSpace = useBottomBarSpace();
  const formatDuration = useFormatDuration();
  const monthStartDay = useMonthStartDay();
  const {length, chooseLength, back, shift, period, today, allowed, ask, read} = useScreenReport();
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const [allShown, setAllShown] = useState(false);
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
        value: ms,
      })),
    [report, known, week, t, formatDuration],
  );
  const {said} = useAppKinds();
  const [pickedKind, setPickedKind] = useState<AppKind | null>(null);
  const everyApp = picked?.apps ?? report?.apps ?? [];
  const kinds = said === null ? [] : gatherByKind(everyApp, said);
  const longestKind = Math.max(1, ...kinds.map(({ms}) => ms));
  // A kind none of these days had narrows nothing.
  const kind = kinds.find(one => one.kind === pickedKind);
  const apps = kind?.apps ?? everyApp;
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

  const [pickedHour, setPickedHour] = useState<number | null>(null);
  const whenWords = useWhenWords();
  const openFigure = (figure: Figure): void => navigate('FigureScreen', {figure, length, back});
  const minuteWords = (minutes: number): string => formatDisplayDate(new Date(2026, 0, 5, 0, minutes), 'time');
  const habits = [
    ...(read && read.habits.picked !== null
      ? [
          {
            label: t('screenTime.pickedUp'),
            figure: minuteWords(read.habits.picked),
            onPress: () => openFigure('picked'),
          },
        ]
      : []),
    ...(read && read.habits.put !== null
      ? [{label: t('screenTime.putDown'), figure: minuteWords(read.habits.put), onPress: () => openFigure('put')}]
      : []),
    ...(read && read.habits.away !== null
      ? [{label: t('screenTime.away'), figure: formatDuration(read.habits.away), onPress: () => openFigure('away')}]
      : []),
  ];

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
                onPress={() => openFigure('phone')}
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
              <NumberTiles testID="phone-tiles" tiles={habits} />
              {InShort ? (
                <InShort
                  area="phone"
                  period={period.period}
                  yearMonth={week ? undefined : periodKeyOf(period.period.start, monthStartDay)}
                />
              ) : null}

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
              {forgotten ? (
                <PrimaryText token="meta" color={colors.secondaryText} style={styles.under}>
                  {t('screenTime.shortMemory')}
                </PrimaryText>
              ) : null}

              {kinds.some(one => one.kind !== 'other') ? (
                <>
                  <ListSection title={t('screenTime.byKind')}>
                    {kinds.map((one, index) => (
                      <ShareRow
                        key={one.kind}
                        index={index}
                        icon={APP_KIND_LOOKS[one.kind].icon}
                        color={APP_KIND_LOOKS[one.kind].color}
                        title={t(`screenTime.kind.${one.kind}`)}
                        figure={formatDuration(one.ms)}
                        note={one.apps
                          .slice(0, NAMED_OF_KIND)
                          .map(({name}) => name)
                          .join(', ')}
                        chosen={kind === one}
                        onPress={() => {
                          setAllShown(false);
                          setPickedKind(current => (current === one.kind ? null : one.kind));
                        }}
                        share={one.ms / longestKind}
                      />
                    ))}
                  </ListSection>
                  <PrimaryText token="meta" color={colors.secondaryText} style={styles.under}>
                    {t('screenTime.tapAKind')}
                  </PrimaryText>
                </>
              ) : null}

              <ListSection
                title={
                  kind
                    ? t(`screenTime.kind.${kind.kind}`)
                    : picked
                      ? t('screenTime.byAppThatDay')
                      : t('screenTime.byApp')
                }>
                {shown.map((app, index) => {
                  const perDayMs = picked ? null : screenPerDay(read.days, app.name, today);
                  const beforeMs = picked ? undefined : report.beforeApps.get(app.app);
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
                          : [
                              t('timeReport.perDay', {length: formatDuration(perDayMs)}),
                              ...(beforeMs === undefined || beforeMs < MINUTE_MS
                                ? []
                                : [t('timeReport.wasBefore', {length: formatDuration(beforeMs)})]),
                            ].join(' · ')
                      }
                      onPress={() => navigate('AppUseScreen', {app: app.app, name: app.name})}
                      share={app.ms / longest}
                    />
                  );
                })}
              </ListSection>
              <View style={styles.actions}>
                {kind ? (
                  <Pill tone="quiet" icon="x" label={t('screenTime.allKinds')} onPress={() => setPickedKind(null)} />
                ) : null}
                {apps.length > TOP ? (
                  <Pill
                    tone="quiet"
                    label={allShown ? t('timeReport.showFewer') : t('timeReport.showAll', {total: apps.length})}
                    onPress={() => setAllShown(all => !all)}
                  />
                ) : null}
                <Pill tone="quiet" icon="target" label={t('screenTime.setGoal')} onPress={setGoal} />
              </View>

              {read.during.length > 0 ? (
                <>
                  <SectionHeader title={t('screenTime.duringTimed')} />
                  <AppsDuringList
                    during={read.during}
                    onOpen={({key, title}) => navigate('TimeDetailScreen', {of: 'activity', key, title, length, back})}
                  />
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
                    onPress={() =>
                      navigate('FigureScreen', {
                        figure: 'phone',
                        length,
                        back,
                        when: whenKey({weekday: null, hour: pickedHour}),
                      })
                    }
                    testID="open-hour"
                  />
                )}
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
