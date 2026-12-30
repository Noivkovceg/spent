import React, {useCallback, useMemo, useState} from 'react';
import {ScrollView, StyleSheet, View, type ScrollViewInstance} from 'react-native';
import {useTranslation} from 'react-i18next';
import {AddFab} from '../../../../ui/atoms/AddFab';
import {AutoBackupBanner} from '../../../../ui/atoms/AutoBackupBanner';
import {IconButton} from '../../../../ui/atoms/IconButton';
import {DataErrorBanner} from '../../../../ui/atoms/DataErrorBanner';
import {Pill} from '../../../../ui/atoms/Pill';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {ListSection} from '../../../../ui/molecules/ListSection';
import {Row} from '../../../../ui/molecules/Row';
import {SectionHeader} from '../../../../ui/molecules/SectionHeader';
import {useListEndSpace} from '../../../../ui/context/BottomBarContext';
import {useCelebrateAllDone} from '../../../../ui/hooks/useCelebrateAllDone';
import {useFabScroll} from '../../../../ui/hooks/useFabScroll';
import {useFormatSpend} from '../../../../ui/hooks/useFormatSpend';
import {useToday} from '../../../../ui/hooks/useFreshWhileFocused';
import {useNow} from '../../../../ui/hooks/useNow';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {SPACE, gs} from '../../../../ui/globalStyles';
import {shiftIsoDay} from '../../../../domain/dates';
import {arrangeTasks, gapsIn, isSameThing, type Span, type TaskData, type TimeEntryData} from '../../../../domain/time';
import type {IsoDay} from '../../../../domain/types';
import {formatDisplayDate} from '../../../../platform/dateFormat';
import {logRejection} from '../../../../platform/errorLog';
import {navigate} from '../../../../platform/navigationUtils';
import {BackToNow} from '../../../../ui/molecules/BackToNow';
import {DayTitle} from '../../../../ui/molecules/DayTitle';
import {TurnPages} from '../../../../ui/molecules/TurnPages';
import {usePickDay} from '../../../../ui/hooks/usePickDay';
import {useTabAgain} from '../../../../ui/hooks/useTabAgain';
import {BackupReminder} from '../../components/BackupReminder';
import {UpdateNotice} from '../../components/UpdateNotice';
import {EntryRow} from '../../components/EntryRow';
import {GettingStarted} from '../../components/GettingStarted';
import {GapRow} from '../../components/GapRow';
import {ScreenToday} from '../../components/ScreenToday';
import {TaskRow} from '../../components/TaskRow';
import {TimerHero} from '../../components/TimerHero';
import {useDay} from '../../hooks/useDay';
import {useTimeCategories} from '../../../../ui/hooks/useTimeCategories';
import {useEntryMenu} from '../../hooks/useEntryMenu';
import {useTaskMenu} from '../../hooks/useTaskMenu';
import {useTaskProgress} from '../../hooks/useTaskProgress';
import {useShowStarted} from '../../hooks/useShowStarted';
import {useTimerActions} from '../../hooks/useTimerActions';

const DOMAINS = ['user', 'currency', 'category'];
const HALF_MINUTE = 30_000;
/** The longest stretches with nothing recorded, offered to fill in. */
const GAPS_SHOWN = 3;

/** Where a line of the day's list begins: a stretch of time, or a gap between two. */
const startOf = (item: TimeEntryData | Span): number => ('id' in item ? item.startAt : item.start);

const openEntry = (entry: TimeEntryData) => navigate('TimeEntryScreen', {entryId: entry.id});
const openTask = (task: TaskData) => navigate('TaskScreen', {taskId: task.id});
const openTasks = () => navigate('TasksScreen');
const openDiary = () => navigate('DiaryScreen');
const openSearch = () => navigate('SearchScreen');
const openAutoBackup = () => navigate('AutoBackupScreen');
const openUpdates = () => navigate('UpdatesScreen');

/** Other features' parts of this page, handed over because no feature imports another. */
interface TodayScreenProps {
  parts: Record<'blocks' | 'habits' | 'review' | 'diary', React.ComponentType<{day: IsoDay}>>;
}

/**
 * The first tab (Spent, stage 1): the timer, what there is to do, where the day's time went and what
 * it cost. The days before are a step back in its title, for correcting them.
 */
export const TodayScreen: React.FC<TodayScreenProps> = ({parts}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const today = useToday();
  const [past, setPast] = useState<IsoDay | null>(null);
  const day = past !== null && past < today ? past : today;
  const isToday = day === today;
  const data = useDay(day);
  const {start, stop, goOn, tick} = useTimerActions();
  const categoryOf = useTimeCategories();
  const formatSpend = useFormatSpend();
  const fabScroll = useFabScroll();
  const listEnd = useListEndSpace();
  const [laterShown, setLaterShown] = useState(false);

  // The one started last first.
  const going = isToday ? (data?.entries ?? []).filter(entry => entry.endAt === null).reverse() : [];
  const [running] = going;
  const now = useNow(running ? HALF_MINUTE : null);

  const shift = useCallback((delta: -1 | 1) => setPast(shiftIsoDay(day, delta)), [day]);
  const pickDay = usePickDay(setPast);
  const goToday = useCallback(() => setPast(null), []);
  const again = useTabAgain<ScrollViewInstance>(goToday, fabScroll.onScroll);
  const {scroller} = again;
  const toTimers = useCallback(() => scroller.current?.scrollTo({y: 0, animated: true}), [scroller]);
  useShowStarted(isToday && data ? going : null, toTimers);
  // The page goes up to its card, where every timer is seen: that the others go on need not be said as well.
  const startSubject = useCallback(
    (subject?: Parameters<typeof start>[0]) => logRejection(start(subject, true)),
    [start],
  );
  const startTask = useCallback((task: TaskData) => startSubject({taskId: task.id}), [startSubject]);
  const startUnnamed = useCallback(() => startSubject(), [startSubject]);
  const stopEntry = useCallback((entry: TimeEntryData) => logRejection(stop(entry.id)), [stop]);
  const stopTask = useCallback((entryId: string) => logRejection(stop(entryId)), [stop]);
  const goOnWith = useCallback((entry: TimeEntryData) => logRejection(goOn(entry)), [goOn]);
  const tickTask = useCallback((task: TaskData) => logRejection(tick(task)), [tick]);

  const openEntryMenu = useEntryMenu({start, stop, goOn});
  const openTaskMenu = useTaskMenu({onTick: tickTask, onStart: startTask, onStop: stopTask});

  const tasks = useMemo(() => arrangeTasks(data?.tasks ?? [], today), [data?.tasks, today]);
  useCelebrateAllDone(`tasks ${today}`, tasks.now.length, tasks.done.length);
  const progress = useTaskProgress(data?.tasks ?? [], now);
  const startable = (data?.recent ?? []).filter(recent => !going.some(entry => isSameThing(entry, recent)));
  // Newest first: the one to correct is almost always the last.
  const entries = [...(data?.entries ?? [])].reverse();
  // Someone who times only a few things is not to be asked about every pause between them.
  const gaps = gapsIn(day, entries, now, data?.blocks)
    .sort((a, b) => b.end - b.start - (a.end - a.start))
    .slice(0, GAPS_SHOWN);
  const fillGap = useCallback(
    (gap: Span) => navigate('TimeEntryScreen', {day, startAt: gap.start, endAt: gap.end}),
    [day],
  );

  const title = isToday
    ? t('time.today')
    : day === shiftIsoDay(today, -1)
      ? t('time.yesterday')
      : formatDisplayDate(day, 'weekdayDayMonth');
  const heroLabel = isToday ? t('time.timeToday') : t('time.timeThatDay');

  const taskRow = (task: TaskData) => (
    <TaskRow
      key={task.id}
      task={task}
      category={categoryOf(task.categoryId)}
      today={today}
      runningEntryId={going.find(entry => entry.taskId === task.id)?.id}
      progress={progress.get(task.id)}
      onOpen={openTask}
      onTick={tickTask}
      onStart={startTask}
      onStop={stopTask}
      onMenu={openTaskMenu}
    />
  );

  return (
    <>
      <PrimaryView colors={colors} useBottomPadding={false} useSidePadding={false}>
        <TurnPages
          at={day}
          onTurn={shift}
          canGoForward={!isToday}
          head={
            <View style={gs.px16}>
              <AppBar
                variant="tab"
                title={
                  <DayTitle title={title} onShift={shift} onPick={() => pickDay(day, today)} canGoForward={!isToday} />
                }
                actions={[
                  <IconButton
                    icon="notebook-pen"
                    accessibilityLabel={t('diary.title')}
                    onPress={openDiary}
                    testID="diary"
                  />,
                  <IconButton icon="search" accessibilityLabel={t('search.title')} onPress={openSearch} />,
                ]}
              />
            </View>
          }>
          <ScrollView
            ref={again.scroller}
            testID="today-scroll"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[gs.px16, {paddingBottom: listEnd}]}
            onScroll={again.onScroll}
            scrollEventThrottle={fabScroll.scrollEventThrottle}>
            <PrimaryText token="body" color={colors.secondaryText} style={styles.date}>
              {formatDisplayDate(day, 'weekdayLong')}
            </PrimaryText>
            <DataErrorBanner domains={DOMAINS} />
            <AutoBackupBanner onPress={openAutoBackup} />
            <TimerHero
              day={day}
              label={heroLabel}
              entries={data?.entries ?? []}
              running={going}
              onStart={isToday ? startUnnamed : undefined}
              onStop={stopEntry}
              onChange={openEntry}
              onGoOn={goOnWith}
            />
            {/* Beside the card: what is started here leaves this row and runs in there. */}
            {isToday && startable.length > 0 ? (
              <>
                <SectionHeader title={t('time.startAgain')} />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.again}
                  contentContainerStyle={styles.againRow}>
                  {startable.map(recent => (
                    <Pill
                      key={recent.title}
                      tone="quiet"
                      icon="play"
                      label={recent.title}
                      onPress={() =>
                        startSubject(
                          recent.taskId
                            ? {taskId: recent.taskId}
                            : {title: recent.title, categoryId: recent.categoryId},
                        )
                      }
                    />
                  ))}
                </ScrollView>
              </>
            ) : null}
            {isToday ? <GettingStarted onStartTimer={startSubject} /> : null}
            <parts.blocks day={day} />
            <parts.review day={day} />
            {isToday ? <BackupReminder onTurnOn={openAutoBackup} /> : null}
            {isToday ? <UpdateNotice onOpen={openUpdates} /> : null}

            {isToday ? (
              <ListSection title={t('tasks.title')} moves>
                {tasks.now.map(taskRow)}
                {tasks.done.map(taskRow)}
                <Row
                  icon="plus"
                  tint={colors.accent}
                  title={t('tasks.add')}
                  onPress={() => navigate('TaskScreen', {})}
                  chevron={false}
                  testID="add-task"
                />
                <Row icon="list-checks" title={t('tasks.all')} onPress={openTasks} testID="all-tasks" />
              </ListSection>
            ) : null}
            {isToday && tasks.later.length > 0 ? (
              <>
                <SectionHeader
                  title={t('tasks.later')}
                  trailing={String(tasks.later.length)}
                  expanded={laterShown}
                  onPress={() => setLaterShown(shown => !shown)}
                  testID="later-tasks"
                />
                {laterShown ? <ListSection>{tasks.later.map(taskRow)}</ListSection> : null}
              </>
            ) : null}

            <parts.habits day={day} />

            <ListSection title={t('time.whereItWent')}>
              {[...entries, ...gaps]
                .sort((a, b) => startOf(b) - startOf(a))
                .map(item =>
                  'id' in item ? (
                    <EntryRow
                      key={item.id}
                      entry={item}
                      category={categoryOf(item.categoryId)}
                      spent={data?.spentDuring.get(item.id) ?? 0}
                      now={now}
                      onPress={openEntry}
                      onMenu={openEntryMenu}
                      onStop={isToday ? stopEntry : undefined}
                      onGoOn={isToday ? goOnWith : undefined}
                    />
                  ) : (
                    <GapRow key={`gap-${item.start}`} gap={item} onPress={fillGap} />
                  ),
                )}
              <Row
                icon="plus"
                tint={colors.accent}
                title={t('time.addByHand')}
                onPress={() => navigate('TimeEntryScreen', {day})}
                chevron={false}
                testID="add-time"
              />
            </ListSection>

            <parts.diary day={day} />

            <ScreenToday day={day} isToday={isToday} />

            <ListSection title={t('time.money')}>
              <Row
                icon="wallet"
                title={isToday ? t('time.spentToday') : t('time.spentThatDay')}
                amount={formatSpend(data?.spent ?? 0).text}
                onPress={() => navigate('EverydayTransactionScreen', {isDate: day})}
                testID="day-spent"
              />
            </ListSection>
          </ScrollView>
        </TurnPages>
      </PrimaryView>
      <BackToNow away={!isToday} label={t('time.today')} onPress={goToday} />
      <AddFab
        kind="expense"
        onPress={() => navigate('AddTransactionsScreen')}
        label={t('home.addTransaction')}
        colors={colors}
        scrolledAway={fabScroll.fabAway}
      />
    </>
  );
};

const styles = StyleSheet.create({
  date: {marginBottom: SPACE.md},
  // The chips run to the screen's edges, their first one on the gutter.
  again: {marginHorizontal: -SPACE.lg},
  againRow: {paddingHorizontal: SPACE.lg, gap: SPACE.sm, paddingVertical: 6},
});
