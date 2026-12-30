import React, {useCallback, useMemo, useState} from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {shiftIsoDay} from '../../../../domain/dates';
import {groupTasks, TASK_GROUPS, type TaskGroup} from '../../../../domain/taskGroups';
import type {TaskData} from '../../../../domain/time';
import {logRejection} from '../../../../platform/errorLog';
import {goBack, navigate} from '../../../../platform/navigationUtils';
import {weekStartOffset, weekStartPreference} from '../../../../platform/weekStart';
import {Pill} from '../../../../ui/atoms/Pill';
import {EmptyState} from '../../../../ui/atoms/EmptyState';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {ListSection} from '../../../../ui/molecules/ListSection';
import {ReorderList} from '../../../../ui/molecules/ReorderList';
import {SectionHeader} from '../../../../ui/molecules/SectionHeader';
import {SegmentedControl} from '../../../../ui/molecules/SegmentedControl';
import {useToday} from '../../../../ui/hooks/useFreshWhileFocused';
import {useNow} from '../../../../ui/hooks/useNow';
import {usePreference} from '../../../../ui/hooks/usePreference';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {useTimeCategories} from '../../../../ui/hooks/useTimeCategories';
import {SPACE, gs} from '../../../../ui/globalStyles';
import {QuickAdd} from '../../components/QuickAdd';
import {TaskRow} from '../../components/TaskRow';
import {useRunningTasks} from '../../hooks/useRunningTasks';
import {useTaskList} from '../../hooks/useTaskList';
import {useMoveTasks} from '../../hooks/useMoveTasks';
import {useTaskMenu} from '../../hooks/useTaskMenu';
import {useTaskProgress} from '../../hooks/useTaskProgress';
import {useTimerActions} from '../../hooks/useTimerActions';

const TITLES = {
  late: 'tasks.late',
  today: 'time.today',
  tomorrow: 'tasks.tomorrow',
  week: 'tasks.thisWeek',
  later: 'tasks.later',
  anyDay: 'tasks.anyDay',
  done: 'tasks.doneLately',
} as const satisfies Record<TaskGroup, string>;

/** expenseDescriptionSchema's longest. */
const MAX_TITLE = 50;
const HALF_MINUTE = 30_000;

const openTask = (task: TaskData) => navigate('TaskScreen', {taskId: task.id});

/** The whole to-do list, by day: what is late first, what has no day in the user's own order, what was done lately last. */
export const TasksScreen = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const today = useToday();
  const weekOffset = weekStartOffset(usePreference(weekStartPreference));
  const {tasks, add, reorder} = useTaskList();
  const {moveToToday} = useMoveTasks();
  const {start, stop, tick} = useTimerActions();
  const running = useRunningTasks();
  const now = useNow(running.size === 0 ? null : HALF_MINUTE);
  const progress = useTaskProgress(tasks ?? [], now);
  const categoryOf = useTimeCategories();
  const [shown, setShown] = useState<'everything' | 'starred'>('everything');
  const [ordering, setOrdering] = useState(false);
  const [doneShown, setDoneShown] = useState(false);

  const list = useMemo(() => (tasks ?? []).filter(task => shown === 'everything' || task.starred), [tasks, shown]);
  const groups = useMemo(() => groupTasks(list, today, weekOffset), [list, today, weekOffset]);
  const anyStarred = (tasks ?? []).some(task => task.starred && task.parentId === null);
  const isEmpty = TASK_GROUPS.every(group => groups[group].length === 0);

  const startTask = useCallback((task: TaskData) => logRejection(start({taskId: task.id})), [start]);
  const stopTask = useCallback((entryId: string) => logRejection(stop(entryId)), [stop]);
  const tickTask = useCallback((task: TaskData) => logRejection(tick(task)), [tick]);
  const openMenu = useTaskMenu({onTick: tickTask, onStart: startTask, onStop: stopTask});
  const oneToToday = useCallback((task: TaskData) => logRejection(moveToToday([task])), [moveToToday]);

  const row = (task: TaskData, dayKnown = false) => (
    <TaskRow
      dayKnown={dayKnown}
      key={task.id}
      task={task}
      category={categoryOf(task.categoryId)}
      today={today}
      runningEntryId={running.get(task.id)}
      progress={progress.get(task.id)}
      onOpen={openTask}
      onTick={tickTask}
      onStart={startTask}
      onStop={stopTask}
      onMenu={openMenu}
      onToday={oneToToday}
    />
  );

  const section = (group: TaskGroup) => {
    const own = groups[group];
    if (own.length === 0) {
      return null;
    }
    if (group === 'done') {
      return (
        <View key={group}>
          <SectionHeader
            title={t(TITLES[group])}
            trailing={String(own.length)}
            expanded={doneShown}
            onPress={() => setDoneShown(was => !was)}
            style={styles.fold}
            testID="done-lately"
          />
          {doneShown ? <ListSection>{own.map(task => row(task))}</ListSection> : null}
        </View>
      );
    }
    // Only among all of them can one be put before another.
    const canOrder = group === 'anyDay' && own.length > 1 && shown === 'everything';
    return (
      <View key={group}>
        <SectionHeader
          title={t(TITLES[group])}
          trailing={String(own.length)}
          tone={group === 'late' ? 'attention' : 'default'}
        />
        {canOrder && ordering ? (
          <>
            <PrimaryText token="meta" color={colors.secondaryText} style={gs.mb8}>
              {t('tasks.orderHint')}
            </PrimaryText>
            <ReorderList
              colors={colors}
              items={own.map(task => {
                const category = categoryOf(task.categoryId);
                return {id: task.id, label: task.title, icon: category?.icon || 'list-checks', color: category?.color};
              })}
              onReorder={ids => logRejection(reorder(ids))}
            />
          </>
        ) : (
          <ListSection moves>{own.map(task => row(task, group === 'tomorrow'))}</ListSection>
        )}
        {group === 'late' && own.length > 1 ? (
          <View style={styles.action}>
            <Pill
              tone="quiet"
              icon="calendar-check"
              label={t('tasks.allToToday')}
              onPress={() => logRejection(moveToToday(own))}
              testID="all-to-today"
            />
          </View>
        ) : null}
        {canOrder ? (
          <View style={styles.action}>
            <Pill
              tone="quiet"
              icon={ordering ? 'check' : 'arrow-up-down'}
              label={ordering ? t('tasks.orderDone') : t('tasks.order')}
              onPress={() => setOrdering(was => !was)}
              testID="order"
            />
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <PrimaryView colors={colors}>
      <AppBar variant="pushed" title={t('tasks.title')} onBack={() => goBack()} />
      <ScrollView
        testID="tasks-scroll"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.page}>
        <QuickAdd
          maxLength={MAX_TITLE}
          onAdd={(title, day) => add(title, day === 'any' ? null : day === 'today' ? today : shiftIsoDay(today, 1))}
        />
        {anyStarred || shown === 'starred' ? (
          <View style={styles.filter}>
            <SegmentedControl<'everything' | 'starred'>
              options={[
                {key: 'everything', label: t('tasks.everything')},
                {key: 'starred', label: t('tasks.starred')},
              ]}
              value={shown}
              onChange={setShown}
            />
          </View>
        ) : null}
        {tasks !== null && isEmpty ? (
          <EmptyState
            colors={colors}
            type="Transactions"
            message={shown === 'starred' ? t('tasks.emptyStarred') : t('tasks.emptyBody')}
          />
        ) : null}
        {TASK_GROUPS.map(section)}
      </ScrollView>
    </PrimaryView>
  );
};

const styles = StyleSheet.create({
  page: {paddingBottom: SPACE.xxl},
  filter: {marginTop: SPACE.md},
  action: {flexDirection: 'row', marginTop: SPACE.md},
  fold: {marginTop: SPACE.sm},
});
