import React, {useMemo, useState} from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {useRoute, type RouteProp} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';
import {Pill} from '../../../../ui/atoms/Pill';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {ChoiceChips} from '../../../../ui/molecules/ChoiceChips';
import {DayBars} from '../../../../ui/molecules/DayBars';
import {HeroButton} from '../../../../ui/molecules/HeroButton';
import {HeroCard} from '../../../../ui/molecules/HeroCard';
import {HourBars} from '../../../../ui/molecules/HourBars';
import {ListSection} from '../../../../ui/molecules/ListSection';
import {Row} from '../../../../ui/molecules/Row';
import {SectionHeader} from '../../../../ui/molecules/SectionHeader';
import {useFormatAmount} from '../../../../ui/hooks/useFormatAmount';
import {useFormatDuration} from '../../../../ui/hooks/useFormatDuration';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {useTimeCategories} from '../../../../ui/hooks/useTimeCategories';
import {SPACE, gs} from '../../../../ui/globalStyles';
import {durationOf, MINUTE_MS} from '../../../../domain/time';
import {busiestHours, type ReportLength} from '../../../../domain/timeReport';
import {titleKey} from '../../../../domain/titleKey';
import {readWhen, whenKey, type When} from '../../../../domain/when';
import {useWhenWords} from '../../../../ui/hooks/useWhenWords';
import {OpenRow} from '../../../../ui/molecules/OpenRow';
import {lastDayOf, periodKeyOf} from '../../../../domain/period';
import {
  formatDisplayDate,
  formatMonthLabel,
  getWeekdayNames,
  getWeekdayShortNames,
} from '../../../../platform/dateFormat';
import {logRejection} from '../../../../platform/errorLog';
import {goBack, navigate} from '../../../../platform/navigationUtils';
import type {HomeStackParamList} from '../../../../navigation/types';
import {useEntryMenu} from '../../hooks/useEntryMenu';
import {useTimeDetail} from '../../hooks/useTimeDetail';
import {useTimerActions} from '../../hooks/useTimerActions';

/** How many sessions show before "Show all". */
const SESSIONS = 8;

/**
 * What stands behind one line of the time report: an activity ("Reading") or a category, over the last
 * weeks or months, with one of them looked at closely. A tap on a bar looks at another.
 */
export const TimeDetailScreen: React.FC = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatDuration = useFormatDuration();
  const formatAmount = useFormatAmount();
  const categoryOf = useTimeCategories();
  const actions = useTimerActions();
  const {start, stop} = actions;
  const openMenu = useEntryMenu(actions);
  const {params} = useRoute<RouteProp<HomeStackParamList, 'TimeDetailScreen'>>();
  const when = readWhen(params.when);
  const whenWords = useWhenWords();
  const {length, chooseLength, shown, pick, monthStartDay} = useTimeDetail(params.of, params.key, params);
  const [allShown, setAllShown] = useState(false);
  const week = length === 'week';
  const detail = shown?.detail;
  const latest = detail?.sessions[0];
  const running = shown?.running;

  const name =
    params.of === 'all'
      ? t('timeReport.total')
      : params.of === 'category'
        ? (categoryOf(params.key || null)?.name ?? t('timeReport.noCategory'))
        : params.title || t('time.noName');
  const title =
    when === null
      ? name
      : params.of === 'all'
        ? whenWords(when)
        : t('statDetail.narrowed', {name, when: whenWords(when)});
  const openWhen = (next: When): void => {
    if (shown) {
      navigate('TimeDetailScreen', {
        of: params.of,
        key: params.key,
        ...(params.title === undefined ? {} : {title: params.title}),
        length,
        back: shown.back,
        when: whenKey({weekday: next.weekday ?? when?.weekday ?? null, hour: next.hour ?? when?.hour ?? null}),
      });
    }
  };

  const periodName = !shown
    ? ''
    : week
      ? shown.back === 0
        ? t('timeReport.thisWeek')
        : t('time.fromTo', {
            from: formatDisplayDate(shown.period.start, 'dayMonth'),
            to: formatDisplayDate(lastDayOf(shown.period), 'dayMonth'),
          })
      : formatMonthLabel(shown.period);

  const bars = useMemo(
    () =>
      (shown?.bars ?? []).map(({period, ms}) => ({
        key: period.start,
        label: formatDisplayDate(period.start, week ? 'dayMonth' : 'monthShort'),
        spoken: t('timeReport.daySpoken', {
          day: week ? formatDisplayDate(period.start, 'dayMonth') : formatMonthLabel(period),
          length: formatDuration(ms),
        }),
        value: ms,
      })),
    [shown?.bars, week, t, formatDuration],
  );

  const change = detail && detail.beforeMs > 0 ? detail.ms - detail.beforeMs : null;
  const compared =
    change === null
      ? undefined
      : Math.abs(change) < MINUTE_MS
        ? t('timeReport.sameAsBefore')
        : change > 0
          ? t(week ? 'timeReport.moreThanBefore' : 'timeReport.moreThanBeforeMonth', {length: formatDuration(change)})
          : t(week ? 'timeReport.lessThanBefore' : 'timeReport.lessThanBeforeMonth', {length: formatDuration(-change)});

  const weekdays = useMemo(() => {
    const names = getWeekdayNames();
    const shortNames = getWeekdayShortNames();
    return (detail?.weekdays ?? []).map((ms, index) => ({
      key: String(index),
      label: shortNames[index] ?? '',
      spoken: t('timeReport.daySpoken', {day: names[index] ?? '', length: formatDuration(ms)}),
      value: ms,
    }));
  }, [detail?.weekdays, t, formatDuration]);
  const [weekday, setWeekday] = useState<string | null>(null);
  const [pickedHour, setPickedHour] = useState<number | null>(null);
  const pickedWeekday = weekdays.find(({key}) => key === weekday);

  const busiest = detail ? busiestHours(detail.hours) : null;
  const clock = (moment: Date): string => formatDisplayDate(moment, 'time');
  const hour = (value: number): string => clock(new Date(2026, 0, 5, value));
  const busiestWords =
    busiest === null ? '' : t('timeReport.busiest', {from: hour(busiest.from), to: hour((busiest.last + 1) % 24)});
  const sessions = detail?.sessions ?? [];

  const startAgain = () =>
    logRejection(
      start(
        latest?.taskId ? {taskId: latest.taskId} : {title: params.title ?? '', categoryId: latest?.categoryId ?? null},
      ).then(() => goBack()),
    );

  return (
    <PrimaryView colors={colors} useBottomPadding={false}>
      <AppBar variant="pushed" title={title} onBack={goBack} />
      <ScrollView testID="time-detail" showsVerticalScrollIndicator={false} contentContainerStyle={gs.pb80}>
        <ChoiceChips<ReportLength>
          choices={[
            {key: 'week', label: t('timeReport.byWeeks')},
            {key: 'month', label: t('timeReport.byMonths')},
          ]}
          value={length}
          onChange={chooseLength}
        />
        <View style={styles.hero}>
          <HeroCard
            testID="time-detail-total"
            label={periodName}
            figure={formatDuration(detail?.ms ?? 0)}
            note={
              detail && detail.count > 0
                ? [
                    t('timeReport.times', {count: detail.count}),
                    ...(detail.count > 1
                      ? [t('timeReport.average', {length: formatDuration(detail.ms / detail.count)})]
                      : []),
                  ].join(' · ')
                : undefined
            }>
            {compared ? (
              <PrimaryText token="meta" color={colors.onHeroQuiet}>
                {compared}
              </PrimaryText>
            ) : null}
            {params.of === 'activity' && params.title && !when ? (
              <View style={[styles.start, compared ? gs.mt10 : undefined]}>
                {running ? (
                  <HeroButton
                    tone="main"
                    icon="square"
                    label={t('time.stop')}
                    onPress={() => logRejection(stop(running.id))}
                  />
                ) : (
                  <HeroButton tone="main" icon="play" label={t('time.start')} onPress={startAgain} />
                )}
              </View>
            ) : null}
          </HeroCard>
        </View>

        <SectionHeader title={week ? t('timeReport.lastWeeks') : t('timeReport.lastMonths')} />
        <View style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
          <DayBars bars={bars} selectedKey={shown?.period.start ?? null} onSelect={pick} />
          <PrimaryText token="meta" color={colors.secondaryText} style={gs.mt10}>
            {t('timeReport.tapABar')}
          </PrimaryText>
        </View>

        {shown && detail && detail.ms > 0 ? (
          <>
            {shown.activities.length > 1 ? (
              <ListSection title={t('timeReport.madeOf')}>
                {shown.activities.map(activity => {
                  const category = categoryOf(
                    detail.sessions.find(entry => titleKey(entry.title) === activity.key)?.categoryId ?? null,
                  );
                  return (
                    <Row
                      key={activity.key || 'unnamed'}
                      icon={category?.icon ? undefined : 'timer'}
                      dynamicIcon={category?.icon || undefined}
                      tint={category?.color}
                      title={activity.title || t('time.noName')}
                      subtitle={t('timeReport.times', {count: activity.count})}
                      amount={formatDuration(activity.ms)}
                      onPress={() =>
                        navigate('TimeDetailScreen', {
                          of: 'activity',
                          key: activity.key,
                          title: activity.title,
                          length,
                          back: shown.back,
                          ...(params.when === undefined ? {} : {when: params.when}),
                        })
                      }
                    />
                  );
                })}
              </ListSection>
            ) : null}

            {when && when.weekday !== null ? null : (
              <>
                <SectionHeader title={t('timeReport.byWeekday')} />
                <View style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
                  <DayBars
                    bars={weekdays}
                    selectedKey={weekday}
                    onSelect={key => setWeekday(current => (current === key ? null : key))}
                  />
                  {pickedWeekday ? (
                    <OpenRow
                      label={whenWords({weekday: Number(pickedWeekday.key), hour: null})}
                      figure={formatDuration(pickedWeekday.value)}
                      onPress={() => openWhen({weekday: Number(pickedWeekday.key), hour: null})}
                      testID="open-weekday"
                    />
                  ) : null}
                </View>
              </>
            )}

            {when && when.hour !== null ? null : (
              <>
                <SectionHeader title={t('timeReport.byHour')} />
                <View style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
                  <HourBars
                    hours={detail.hours}
                    busiest={busiest}
                    spoken={busiestWords}
                    picked={pickedHour}
                    onPick={next => setPickedHour(current => (current === next ? null : next))}
                    spokenOf={one =>
                      t('timeReport.daySpoken', {
                        day: whenWords({weekday: null, hour: one}),
                        length: formatDuration(detail.hours[one] ?? 0),
                      })
                    }
                  />
                  {pickedHour === null ? null : (
                    <OpenRow
                      label={whenWords({weekday: null, hour: pickedHour})}
                      figure={formatDuration(detail.hours[pickedHour] ?? 0)}
                      onPress={() => openWhen({weekday: null, hour: pickedHour})}
                      testID="open-hour"
                    />
                  )}
                  <PrimaryText token="meta" color={colors.secondaryText} style={gs.mt10}>
                    {busiestWords}
                  </PrimaryText>
                </View>
              </>
            )}

            {detail.spent > 0 ? (
              <ListSection title={t('timeReport.paidDuring')}>
                <Row
                  icon="wallet"
                  title={t('timeReport.paidTotal', {amount: formatAmount(detail.spent)})}
                  onPress={() =>
                    navigate('MoneyDetailScreen', {
                      of: params.of === 'category' ? 'duringCategory' : 'during',
                      key: params.of === 'all' ? '*' : params.key,
                      yearMonth: periodKeyOf(shown.period.start, monthStartDay),
                    })
                  }
                  testID="open-paid"
                />
              </ListSection>
            ) : null}

            <ListSection title={t('timeReport.sessions')}>
              {(allShown ? sessions : sessions.slice(0, SESSIONS)).map(entry => (
                <Row
                  // An entry cut down to an hour may come more than once.
                  key={`${entry.id} ${entry.startAt}`}
                  icon="clock-3"
                  tint={categoryOf(entry.categoryId)?.color}
                  title={formatDisplayDate(new Date(entry.startAt), 'weekdayDayMonth')}
                  subtitle={[
                    t('time.fromTo', {
                      from: clock(new Date(entry.startAt)),
                      to: entry.endAt === null ? t('time.now') : clock(new Date(entry.endAt)),
                    }),
                    ...(params.of !== 'activity' ? [entry.title || t('time.noName')] : []),
                  ].join(' · ')}
                  amount={formatDuration(durationOf(entry, shown.now))}
                  onPress={() => navigate('TimeEntryScreen', {entryId: entry.id})}
                  // A part of an entry is not the entry: what its menu does would be done to the part.
                  {...(when
                    ? {}
                    : {
                        onLongPress: () => openMenu(entry),
                        accessibilityActions: [{name: 'menu', label: t('common.moreActions')}],
                        onAccessibilityAction: () => openMenu(entry),
                      })}
                />
              ))}
            </ListSection>
            {sessions.length > SESSIONS ? (
              <View style={styles.more}>
                <Pill
                  tone="quiet"
                  label={allShown ? t('timeReport.showFewer') : t('timeReport.showAll', {total: sessions.length})}
                  onPress={() => setAllShown(all => !all)}
                />
              </View>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </PrimaryView>
  );
};

const styles = StyleSheet.create({
  hero: {marginTop: SPACE.md},
  start: {flexDirection: 'row'},
  card: {padding: SPACE.lg},
  more: {alignItems: 'flex-start', marginTop: SPACE.sm},
});
