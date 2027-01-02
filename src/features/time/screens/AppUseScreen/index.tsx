import React, {useMemo, useState} from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {useRoute, type RouteProp} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';
import {SheetManager} from 'react-native-actions-sheet';
import {kindOfApp} from '../../../../domain/appKinds';
import {shiftIsoDay} from '../../../../domain/dates';
import {whenKey} from '../../../../domain/when';
import {useWhenWords} from '../../../../ui/hooks/useWhenWords';
import {OpenRow} from '../../../../ui/molecules/OpenRow';
import {periodKeyOf} from '../../../../domain/period';
import {MINUTE_MS} from '../../../../domain/time';
import {busiestHours} from '../../../../domain/timeReport';
import type {HomeStackParamList} from '../../../../navigation/types';
import {formatDisplayDate} from '../../../../platform/dateFormat';
import {goBack, navigate} from '../../../../platform/navigationUtils';
import {Pill} from '../../../../ui/atoms/Pill';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {SPACE, gs} from '../../../../ui/globalStyles';
import {useFormatDuration} from '../../../../ui/hooks/useFormatDuration';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {useTimeCategories} from '../../../../ui/hooks/useTimeCategories';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {DayBars} from '../../../../ui/molecules/DayBars';
import {HeroCard} from '../../../../ui/molecules/HeroCard';
import {HourBars} from '../../../../ui/molecules/HourBars';
import {ListSection} from '../../../../ui/molecules/ListSection';
import {Row} from '../../../../ui/molecules/Row';
import {SectionHeader} from '../../../../ui/molecules/SectionHeader';
import {ShareRow} from '../../../../ui/molecules/ShareRow';
import {TurnPages} from '../../../../ui/molecules/TurnPages';
import {ReportPeriodHead} from '../../components/ReportPeriodHead';
import {APP_KIND_LOOKS} from '../../appKindLooks';
import {useAppDetail} from '../../hooks/useAppDetail';
import {useAppKinds} from '../../hooks/useAppKinds';

/** A month names every fifth day under its bars. */
const NAMED_EVERY = 5;
/** A goal set in a month's last week is for the month to come. */
const GOAL_AHEAD_DAYS = 7;

/** One app over a week or a month: how long, on which days, at which hours, and what was going on meanwhile. */
export const AppUseScreen: React.FC = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatDuration = useFormatDuration();
  const categoryOf = useTimeCategories();
  const {params} = useRoute<RouteProp<HomeStackParamList, 'AppUseScreen'>>();
  const {length, chooseLength, back, shift, period, today, monthStartDay, detail} = useAppDetail(
    params.app,
    params.name,
  );
  const {said, say} = useAppKinds();
  const kind = kindOfApp(params.app, said ?? new Map());
  const week = length === 'week';
  const whenWords = useWhenWords();
  const [pickedHour, setPickedHour] = useState<number | null>(null);
  const bars = useMemo(
    () =>
      (detail?.days ?? []).map(({day, ms}, index) => ({
        key: day,
        label: week
          ? formatDisplayDate(day, 'weekdayShort')
          : index === 0 || (index + 1) % NAMED_EVERY === 0
            ? String(Number(day.slice(8)))
            : '',
        spoken: t('timeReport.daySpoken', {day: formatDisplayDate(day, 'weekdayLong'), length: formatDuration(ms)}),
        value: ms,
      })),
    [detail, week, t, formatDuration],
  );
  const change =
    detail && detail.perDayMs !== null && detail.beforePerDayMs !== null
      ? detail.perDayMs - detail.beforePerDayMs
      : null;
  const compared =
    change === null
      ? null
      : Math.abs(change) < MINUTE_MS
        ? t('timeReport.sameAsBefore')
        : change > 0
          ? t(week ? 'screenTime.moreThanBefore' : 'screenTime.moreThanBeforeMonth', {length: formatDuration(change)})
          : t(week ? 'screenTime.lessThanBefore' : 'screenTime.lessThanBeforeMonth', {length: formatDuration(-change)});
  const busiest = detail?.hours ? busiestHours(detail.hours) : null;
  const clock = (hour: number): string => formatDisplayDate(new Date(2026, 0, 5, hour), 'time');
  const busiestWords =
    busiest === null ? '' : t('timeReport.busiest', {from: clock(busiest.from), to: clock((busiest.last + 1) % 24)});

  return (
    <PrimaryView colors={colors} useBottomPadding={false}>
      <AppBar variant="pushed" title={params.name} onBack={goBack} />
      <TurnPages at={period.period.start} of={length} onTurn={shift} canGoForward={back > 0}>
        <ScrollView testID="app-use" showsVerticalScrollIndicator={false} contentContainerStyle={gs.pb80}>
          <ReportPeriodHead length={length} chooseLength={chooseLength} back={back} shift={shift} period={period} />
          <HeroCard
            testID="app-use-total"
            label={t('screenTime.inAll')}
            figure={formatDuration(detail?.ms ?? 0)}
            note={
              detail && detail.ms > 0
                ? [
                    t('screenTime.opens', {count: detail.opens}),
                    ...(detail.perDayMs === null
                      ? []
                      : [t('timeReport.perDay', {length: formatDuration(detail.perDayMs)})]),
                  ].join(' · ')
                : undefined
            }>
            {compared ? (
              <PrimaryText token="meta" color={colors.onHeroQuiet}>
                {compared}
              </PrimaryText>
            ) : null}
          </HeroCard>
          {said ? (
            <ListSection style={gs.mt10}>
              <Row
                icon={APP_KIND_LOOKS[kind].icon}
                tint={APP_KIND_LOOKS[kind].color}
                title={t('screenTime.countsAs')}
                value={t(`screenTime.kind.${kind}`)}
                container="grouped"
                onPress={() => {
                  void SheetManager.show('app-kind-sheet', {
                    payload: {name: params.name, current: kind, onSelect: chosen => say(params.app, chosen)},
                  });
                }}
                testID="app-kind"
              />
            </ListSection>
          ) : null}
          <View style={styles.actions}>
            <Pill
              tone="quiet"
              icon="target"
              label={t('screenTime.setGoal')}
              onPress={() =>
                navigate('MonthGoalScreen', {
                  month: periodKeyOf(shiftIsoDay(today, GOAL_AHEAD_DAYS), monthStartDay),
                  kind: 'screen',
                  title: params.name,
                  baseline: Math.round((detail?.perDayMs ?? 0) / MINUTE_MS),
                })
              }
            />
          </View>

          {detail && detail.ms > 0 ? (
            <>
              <SectionHeader title={t('timeReport.byDay')} />
              <View style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
                <DayBars
                  bars={bars}
                  selectedKey={null}
                  onSelect={key => {
                    const day = detail.days.find(one => one.day === key)?.day;
                    if (day) {
                      navigate('TabStack', {screen: 'CalendarScreen', params: {day}});
                    }
                  }}
                />
                <PrimaryText token="meta" color={colors.secondaryText} style={gs.mt10}>
                  {t('screenTime.tapADay')}
                </PrimaryText>
              </View>
              {detail.beside.length > 0 ? (
                <ListSection title={t('moneyReport.during')}>
                  {detail.beside.map(({key, title, categoryId, ms}, index) => {
                    const category = categoryOf(categoryId);
                    return (
                      <ShareRow
                        key={key ?? 'untimed'}
                        index={index}
                        icon={category?.icon || undefined}
                        color={category?.color ?? colors.secondaryText}
                        title={key === null ? t('screenTime.nothingTimed') : title || t('time.noName')}
                        figure={formatDuration(ms)}
                        share={ms / detail.ms}
                        onPress={
                          key === null
                            ? undefined
                            : () => navigate('TimeDetailScreen', {of: 'activity', key, title, length, back})
                        }
                      />
                    );
                  })}
                </ListSection>
              ) : null}
              {detail.hours ? (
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
                          length: formatDuration(detail.hours?.[one] ?? 0),
                        })
                      }
                    />
                    {pickedHour === null ? null : (
                      <OpenRow
                        label={whenWords({weekday: null, hour: pickedHour})}
                        figure={formatDuration(detail.hours[pickedHour] ?? 0)}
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
              ) : (
                <PrimaryText token="meta" color={colors.secondaryText} style={gs.mt10}>
                  {t('screenTime.whenUnknown')}
                </PrimaryText>
              )}
            </>
          ) : detail ? (
            <PrimaryText token="body" color={colors.secondaryText} style={gs.mt10}>
              {t('screenTime.notOpened')}
            </PrimaryText>
          ) : null}
        </ScrollView>
      </TurnPages>
    </PrimaryView>
  );
};

const styles = StyleSheet.create({
  card: {padding: SPACE.lg},
  actions: {flexDirection: 'row', marginTop: SPACE.sm},
});
