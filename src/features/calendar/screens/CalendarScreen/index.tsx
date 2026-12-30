import React, {useCallback, useState} from 'react';
import {StyleSheet, View, type ScrollViewInstance} from 'react-native';
import {useTranslation} from 'react-i18next';
import {AddFab} from '../../../../ui/atoms/AddFab';
import {IconButton} from '../../../../ui/atoms/IconButton';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {AppsToggle} from '../../../../ui/molecules/AppsToggle';
import {BackToNow} from '../../../../ui/molecules/BackToNow';
import {SegmentedControl} from '../../../../ui/molecules/SegmentedControl';
import {TurnPages} from '../../../../ui/molecules/TurnPages';
import {useAppUse} from '../../../../ui/hooks/useAppUse';
import {useFabScroll} from '../../../../ui/hooks/useFabScroll';
import {useScreenDays} from '../../../../ui/hooks/useScreenDays';
import {useTabAgain} from '../../../../ui/hooks/useTabAgain';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {SPACE, gs} from '../../../../ui/globalStyles';
import {lastDayOf} from '../../../../domain/period';
import {logRejection} from '../../../../platform/errorLog';
import {navigate} from '../../../../platform/navigationUtils';
import {CalendarTitle} from '../../components/CalendarTitle';
import {DayView} from '../../components/DayView';
import {MonthView} from '../../components/MonthView';
import {WeekView} from '../../components/WeekView';
import {useAddMenu} from '../../hooks/useAddMenu';
import {useCalendarRows} from '../../hooks/useCalendarRows';
import {useCalendarView, type CalendarSpan} from '../../hooks/useCalendarView';

/** The days before and after are read along, so a step to one is there at once. */
const AHEAD = 1;

const openSearch = () => navigate('SearchScreen');

/**
 * The Calendar tab (Spent, stage 2): a day on its time line, the time blocks behind and what was done
 * on them; a week of such days side by side; a month of them, small.
 */
export const CalendarScreen = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const view = useCalendarView();
  const {span, day, today, period} = view;
  const rows = useCalendarRows(period.start, lastDayOf(period), span === 'day' ? AHEAD : 0);
  const appUse = useAppUse();
  const phone = useScreenDays(period, appUse.shown);
  const appsToggle = <AppsToggle use={appUse} />;
  const fabScroll = useFabScroll();
  const [compare, setCompare] = useState(false);
  const openAddMenu = useAddMenu(day);
  const add = useCallback(() => logRejection(openAddMenu(null)), [openAddMenu]);

  // Pressed again: today, and on it the hour it is.
  const [toNow, setToNow] = useState(0);
  const {holdsToday, goToday} = view;
  const again = useTabAgain<ScrollViewInstance>(
    useCallback(() => (holdsToday ? setToNow(count => count + 1) : goToday()), [holdsToday, goToday]),
    fabScroll.onScroll,
    `${span} ${period.start}`,
  );

  const page = {
    period,
    today,
    rows,
    phone,
    appsToggle,
    onOpenDay: view.openDay,
    scroller: again.scroller,
    onScroll: again.onScroll,
    scrollEventThrottle: fabScroll.scrollEventThrottle,
  };

  return (
    <>
      <PrimaryView colors={colors} useBottomPadding={false} useSidePadding={false}>
        <TurnPages
          at={period.start}
          of={span}
          onTurn={view.step}
          canGoForward
          head={
            <View style={gs.px16}>
              <AppBar
                variant="tab"
                title={<CalendarTitle title={view.title} span={span} onStep={view.step} onPickDate={view.pickDate} />}
                actions={[<IconButton icon="search" accessibilityLabel={t('search.title')} onPress={openSearch} />]}
              />
              <View style={styles.spans}>
                <View style={gs.flex1}>
                  <SegmentedControl<CalendarSpan>
                    semantics="tabs"
                    options={[
                      {key: 'day', label: t('schedule.day')},
                      {key: 'week', label: t('timeReport.week')},
                      {key: 'month', label: t('timeReport.month')},
                    ]}
                    value={span}
                    onChange={view.setSpan}
                    stackAtLargeText={false}
                  />
                </View>
                <IconButton
                  icon="layers"
                  accessibilityLabel={t('schedule.weekPlan')}
                  onPress={() => navigate('WeekPlanScreen')}
                  testID="week-plan"
                />
              </View>
            </View>
          }>
          {span === 'day' ? (
            <DayView
              day={day}
              today={today}
              rows={rows}
              phone={phone.get(day) ?? null}
              appsToggle={appsToggle}
              compare={compare}
              onCompare={setCompare}
              toNow={toNow}
              onScroll={fabScroll.onScroll}
              scrollEventThrottle={fabScroll.scrollEventThrottle}
            />
          ) : span === 'week' ? (
            <WeekView key={period.start} {...page} />
          ) : (
            <MonthView key={period.start} {...page} />
          )}
        </TurnPages>
      </PrimaryView>
      <BackToNow away={!holdsToday} label={t('time.today')} onPress={goToday} />
      <AddFab
        kind="rule"
        onPress={add}
        label={t('schedule.addToDay')}
        colors={colors}
        scrolledAway={fabScroll.fabAway}
      />
    </>
  );
};

const styles = StyleSheet.create({
  spans: {flexDirection: 'row', alignItems: 'center', gap: SPACE.xs, marginRight: -SPACE.md},
});
