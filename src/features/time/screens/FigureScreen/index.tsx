import React, {useMemo, useState} from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {useRoute, type RouteProp} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';
import {besideFigure, unitOf, type Figure} from '../../../../domain/figures';
import {lastDayOf, periodKeyOf} from '../../../../domain/period';
import type {ReportLength} from '../../../../domain/timeReport';
import {readWhen} from '../../../../domain/when';
import type {IsoDay} from '../../../../domain/types';
import type {HomeStackParamList} from '../../../../navigation/types';
import {
  formatDisplayDate,
  formatMonthLabel,
  getWeekdayNames,
  getWeekdayShortNames,
} from '../../../../platform/dateFormat';
import {goBack, navigate} from '../../../../platform/navigationUtils';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {SPACE, gs} from '../../../../ui/globalStyles';
import {useAppIcons} from '../../../../ui/hooks/useAppIcons';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {useTimeCategories} from '../../../../ui/hooks/useTimeCategories';
import {useWhenWords} from '../../../../ui/hooks/useWhenWords';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {ChoiceChips} from '../../../../ui/molecules/ChoiceChips';
import {DayBars} from '../../../../ui/molecules/DayBars';
import {HeroCard} from '../../../../ui/molecules/HeroCard';
import {ListSection} from '../../../../ui/molecules/ListSection';
import {OpenRow} from '../../../../ui/molecules/OpenRow';
import {Row} from '../../../../ui/molecules/Row';
import {SectionHeader} from '../../../../ui/molecules/SectionHeader';
import {ShareRow} from '../../../../ui/molecules/ShareRow';
import {ShowAll} from '../../../../ui/molecules/ShowAll';
import {AppTile} from '../../components/AppTile';
import {useFigure} from '../../hooks/useFigure';
import {useFigureWords} from '../../hooks/useFigureWords';

/** A month names every fifth day under its bars. */
const NAMED_EVERY = 5;
/** How many rows show before "Show all". */
const FEW = 6;
/** Bars of times of day stand on the earliest one, less this: from midnight they would all look alike. */
const CLOCK_FOOT = 60;

/** What a bar of `value` is as tall as; times of day are drawn from their earliest. */
const tallness = (figure: Figure, values: ReadonlyArray<number | null>): ((value: number | null) => number) => {
  const foot =
    unitOf(figure) === 'clock' ? Math.min(...values.filter(value => value !== null), Infinity) - CLOCK_FOOT : 0;
  // Shares and counts under one would be lost among bars measured from 1.
  const times = unitOf(figure) === 'share' ? 1000 : 1;
  return value => (value === null ? 0 : (value - foot) * times);
};

const showDay = (day: IsoDay): void => navigate('TabStack', {screen: 'CalendarScreen', params: {day}});

/**
 * One figure of Stats by itself, opened by a tap on it: the last weeks or months side by side, the days and
 * weekdays of the one looked at, and what stands out in it. The figures that stood beside it are a tap away.
 */
export const FigureScreen: React.FC = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const categoryOf = useTimeCategories();
  const words = useFigureWords();
  const whenWords = useWhenWords();
  const {params} = useRoute<RouteProp<HomeStackParamList, 'FigureScreen'>>();
  const [figure, setFigure] = useState<Figure>(params.figure);
  const when = readWhen(params.when);
  const {length, chooseLength, shown, pick, weekOffset, monthStartDay} = useFigure(figure, params);
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const [weekday, setWeekday] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const week = length === 'week';
  const isClock = unitOf(figure) === 'clock';
  const apps = useMemo(() => (all ? shown?.apps : shown?.apps.slice(0, FEW)) ?? [], [shown, all]);
  const icons = useAppIcons(apps.map(({app}) => app));

  const nameOf = (period: {start: IsoDay; next: IsoDay}): string =>
    week
      ? t('time.fromTo', {
          from: formatDisplayDate(period.start, 'dayMonth'),
          to: formatDisplayDate(lastDayOf(period), 'dayMonth'),
        })
      : formatMonthLabel(period);
  const sayOrNot = (value: number | null, say = words.say): string =>
    value === null ? t('lifeTrends.notKnown') : say(figure, value);

  const barTall = tallness(figure, shown?.bars.map(({value}) => value) ?? []);
  const dayTall = tallness(figure, shown?.days.map(({value}) => value) ?? []);
  const day = shown?.days.find(one => one.day === pickedDay);
  const weekdays = Array.from({length: 7}, (_, index) => (index + weekOffset) % 7).map(index => ({
    index,
    value: shown?.weekdays[index] ?? null,
  }));
  const weekdayTall = tallness(
    figure,
    weekdays.map(({value}) => value),
  );
  const pickedWeekday = weekdays.find(({index}) => String(index) === weekday);
  const isKnown = shown !== null && shown.days.some(({value}) => value !== null);
  const card = [gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}];
  const top = shown?.top ?? [];
  const longest = shown?.apps[0]?.ms ?? 1;

  /** The page of everything the figure is about. */
  const openWhole = (): void => {
    if (!shown) {
      return;
    }
    if (besideFigure(figure).includes('payments')) {
      navigate('MoneyDetailScreen', {of: 'all', key: '', yearMonth: periodKeyOf(shown.period.start, monthStartDay)});
    } else {
      navigate('TimeDetailScreen', {of: 'all', key: '', length, back: shown.back});
    }
  };
  const hasWhole = besideFigure(figure).some(one => one === 'payments' || one === 'started');

  return (
    <PrimaryView colors={colors} useBottomPadding={false}>
      <AppBar variant="pushed" title={when ? whenWords(when) : words.name(figure)} onBack={goBack} />
      <ScrollView testID="figure-page" showsVerticalScrollIndicator={false} contentContainerStyle={gs.pb80}>
        {when || besideFigure(figure).length < 2 ? null : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <ChoiceChips<Figure>
              oneRow
              // The one it was opened for comes first: further along, its chip could be off the screen.
              choices={[params.figure, ...besideFigure(figure).filter(key => key !== params.figure)].map(key => ({
                key,
                label: words.name(key),
              }))}
              value={figure}
              onChange={next => {
                setFigure(next);
                setPickedDay(null);
                setWeekday(null);
                setAll(false);
              }}
            />
          </ScrollView>
        )}
        <HeroCard
          testID="figure-total"
          label={shown ? nameOf(shown.period) : ''}
          figure={shown ? sayOrNot(shown.value) : ''}
          note={
            shown && shown.before !== null ? t('statDetail.was', {value: words.say(figure, shown.before)}) : undefined
          }
        />
        {hasWhole && shown ? <OpenRow label={t('statDetail.behind')} onPress={openWhole} testID="open-behind" /> : null}

        <View style={styles.length}>
          <ChoiceChips<ReportLength>
            choices={[
              {key: 'week', label: t('timeReport.byWeeks')},
              {key: 'month', label: t('timeReport.byMonths')},
            ]}
            value={length}
            onChange={next => {
              setPickedDay(null);
              chooseLength(next);
            }}
          />
        </View>
        <View style={card}>
          <DayBars
            bars={(shown?.bars ?? []).map(({period, value}) => ({
              key: period.start,
              label: formatDisplayDate(period.start, week ? 'dayMonth' : 'monthShort'),
              spoken: t('timeReport.daySpoken', {day: nameOf(period), length: sayOrNot(value)}),
              value: barTall(value),
            }))}
            selectedKey={shown?.period.start ?? null}
            onSelect={start => {
              setPickedDay(null);
              pick(start);
            }}
          />
          <PrimaryText token="meta" color={colors.secondaryText} style={gs.mt10}>
            {isClock ? t('statDetail.laterTaller') : t('timeReport.tapABar')}
          </PrimaryText>
        </View>

        {shown && !isKnown ? (
          <PrimaryText token="body" color={colors.secondaryText} style={gs.mt10}>
            {t('statDetail.none')}
          </PrimaryText>
        ) : null}
        {shown && isKnown ? (
          <>
            <SectionHeader title={t('timeReport.byDay')} />
            <View style={card}>
              <DayBars
                bars={shown.days.map((one, index) => ({
                  key: one.day,
                  label: week
                    ? formatDisplayDate(one.day, 'weekdayShort')
                    : index === 0 || (index + 1) % NAMED_EVERY === 0
                      ? String(Number(one.day.slice(8)))
                      : '',
                  spoken: t('timeReport.daySpoken', {
                    day: formatDisplayDate(one.day, 'weekdayLong'),
                    length: sayOrNot(one.value, words.sayDay),
                  }),
                  value: dayTall(one.value),
                }))}
                selectedKey={pickedDay}
                onSelect={key => setPickedDay(now => (now === key ? null : key))}
              />
              {day ? (
                <OpenRow
                  label={t('statDetail.seeDay', {day: formatDisplayDate(day.day, 'weekdayDayMonth')})}
                  figure={unitOf(figure) === 'days' ? undefined : sayOrNot(day.value, words.sayDay)}
                  onPress={() => showDay(day.day)}
                  testID="open-day"
                />
              ) : null}
            </View>

            {apps.length > 0 ? (
              <>
                <ListSection title={t('screenTime.byApp')}>
                  {apps.map((app, index) => (
                    <ShareRow
                      key={app.app}
                      index={index}
                      tile={<AppTile icon={icons.get(app.app)} />}
                      color={colors.accent}
                      title={app.name}
                      figure={words.say('phone', app.ms)}
                      share={app.ms / longest}
                      onPress={() => navigate('AppUseScreen', {app: app.app, name: app.name})}
                    />
                  ))}
                </ListSection>
                <ShowAll total={shown.apps.length} few={FEW} all={all} onToggle={() => setAll(now => !now)} />
              </>
            ) : null}

            {shown.incomes.length > 0 ? (
              <ListSection title={t('statDetail.incomes')}>
                {shown.incomes.map(income => {
                  const category = categoryOf(income.categoryId);
                  return (
                    <Row
                      key={income.id}
                      icon={category ? undefined : 'wallet'}
                      dynamicIcon={category?.icon || undefined}
                      tint={category?.color}
                      title={income.note || category?.name || t('statDetail.received')}
                      subtitle={formatDisplayDate(income.date, 'weekdayDayMonth')}
                      amount={words.say('received', income.amount)}
                      onPress={() => navigate('UpdateIncomeScreen', {incomeId: income.id})}
                    />
                  );
                })}
              </ListSection>
            ) : null}

            {when && when.weekday !== null ? null : (
              <>
                <SectionHeader title={t('timeReport.byWeekday')} />
                <View style={card}>
                  <DayBars
                    bars={weekdays.map(({index, value}) => ({
                      key: String(index),
                      label: getWeekdayShortNames()[index] ?? '',
                      spoken: t('timeReport.daySpoken', {
                        day: getWeekdayNames()[index] ?? '',
                        length: sayOrNot(value, words.sayDay),
                      }),
                      value: weekdayTall(value),
                    }))}
                    selectedKey={weekday}
                    onSelect={key => setWeekday(now => (now === key ? null : key))}
                  />
                  <PrimaryText token="meta" color={colors.secondaryText} style={gs.mt10}>
                    {pickedWeekday
                      ? t('timeReport.daySpoken', {
                          day: getWeekdayNames()[pickedWeekday.index] ?? '',
                          length: sayOrNot(pickedWeekday.value, words.sayDay),
                        })
                      : t(unitOf(figure) === 'days' ? 'statDetail.sumDay' : 'statDetail.averageDay')}
                  </PrimaryText>
                </View>
              </>
            )}

            {shown.entries.length > 0 ? (
              <>
                <ListSection title={t('statDetail.longestOnes')}>
                  {(all ? shown.entries : shown.entries.slice(0, FEW)).map(({entry, ms}) => {
                    const category = categoryOf(entry.categoryId);
                    return (
                      <Row
                        key={entry.id}
                        icon={category?.icon ? undefined : 'timer'}
                        dynamicIcon={category?.icon || undefined}
                        tint={category?.color}
                        title={entry.title || t('time.noName')}
                        subtitle={formatDisplayDate(new Date(entry.startAt), 'weekdayDayMonth')}
                        amount={words.say('longest', ms)}
                        onPress={() => navigate('TimeEntryScreen', {entryId: entry.id})}
                      />
                    );
                  })}
                </ListSection>
                <ShowAll total={shown.entries.length} few={FEW} all={all} onToggle={() => setAll(now => !now)} />
              </>
            ) : top.length > 0 && apps.length === 0 ? (
              <>
                <ListSection
                  title={t(
                    unitOf(figure) === 'days'
                      ? 'statDetail.whichDays'
                      : isClock
                        ? 'statDetail.latest'
                        : 'statDetail.highest',
                  )}>
                  {(all ? top : top.slice(0, FEW)).map(one => (
                    <Row
                      key={one.day}
                      icon="calendar"
                      title={formatDisplayDate(one.day, 'weekdayDayMonth')}
                      amount={unitOf(figure) === 'days' ? undefined : words.sayDay(figure, one.value)}
                      onPress={() => showDay(one.day)}
                    />
                  ))}
                </ListSection>
                <ShowAll total={top.length} few={FEW} all={all} onToggle={() => setAll(now => !now)} />
              </>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </PrimaryView>
  );
};

const styles = StyleSheet.create({
  card: {padding: SPACE.lg},
  length: {marginTop: SPACE.lg},
});
