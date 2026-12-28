import React, {useCallback} from 'react';
import {StyleSheet, View, type AccessibilityActionEvent} from 'react-native';
import {useTranslation} from 'react-i18next';
import {Row} from '../../../ui/molecules/Row';
import {Icon} from '../../../ui/atoms/Icons';
import {Pill} from '../../../ui/atoms/Pill';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {momentOfMinute} from '../../../domain/blocks';
import type {TaskProgress} from '../../../domain/taskGroups';
import {MINUTE_MS, type TaskData} from '../../../domain/time';
import type {CategoryRef, IsoDay} from '../../../domain/types';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {Tick} from '../../../ui/atoms/Tick';

interface TaskRowProps {
  task: TaskData;
  category: CategoryRef | undefined;
  today: IsoDay;
  /** The timer that runs on it, by its entry; undefined when none does. */
  runningEntryId?: string;
  /** Its steps and the time spent on it, when there are any. */
  progress?: TaskProgress;
  onOpen: (task: TaskData) => void;
  onTick: (task: TaskData) => void;
  onStart: (task: TaskData) => void;
  onStop: (entryId: string) => void;
  /** Offered in place of Start on a late task: it is for today now. */
  onToday?: (task: TaskData) => void;
}

/** One task: tick it off, start its timer, or tap it to change it. */
export const TaskRow: React.FC<TaskRowProps> = React.memo(
  ({task, category, today, runningEntryId, progress, onOpen, onTick, onStart, onStop, onToday}) => {
    const {t} = useTranslation();
    const colors = useThemeColors();
    const formatDuration = useFormatDuration();
    const running = runningEntryId !== undefined;
    const done = task.doneAt !== null;
    const overdue = !done && task.plannedDay !== null && task.plannedDay < today;
    const when =
      task.plannedDay === null || task.plannedDay === today
        ? ''
        : overdue
          ? t('tasks.overdue', {day: formatDisplayDate(task.plannedDay, 'dayMonth')})
          : formatDisplayDate(task.plannedDay, 'weekdayDayMonth');
    const time =
      task.startMinute === null
        ? ''
        : formatDisplayDate(new Date(momentOfMinute(task.plannedDay ?? today, task.startMinute)), 'time');
    const steps =
      progress && progress.steps > 0 ? t('tasks.stepsDone', {done: progress.stepsDone, steps: progress.steps}) : '';
    const usedMs = progress?.usedMs ?? 0;
    const planned = task.minutes === null ? '' : formatDuration(task.minutes * MINUTE_MS);
    const length =
      usedMs >= MINUTE_MS
        ? planned
          ? t('tasks.usedOfPlanned', {used: formatDuration(usedMs), planned})
          : t('tasks.used', {length: formatDuration(usedMs)})
        : planned
          ? t('tasks.planned', {length: planned})
          : '';
    const parts = [when, time, steps, length, category?.name].filter((part): part is string => Boolean(part));
    const repeats = task.repeatEvery !== null;
    const marks = [task.starred ? t('tasks.hasStar') : '', repeats ? t('tasks.repeats') : ''].filter(Boolean);

    const tick = useCallback(() => onTick(task), [onTick, task]);
    const startOrStop = useCallback(
      () => (runningEntryId === undefined ? onStart(task) : onStop(runningEntryId)),
      [runningEntryId, onStop, onStart, task],
    );
    const toToday = useCallback(() => onToday?.(task), [onToday, task]);
    const movable = overdue && !running && onToday !== undefined;
    const tickLabel = done ? t('tasks.markOpen', {title: task.title}) : t('tasks.markDone', {title: task.title});
    const onAction = useCallback(
      (event: AccessibilityActionEvent) => {
        switch (event.nativeEvent.actionName) {
          case 'tick':
            tick();
            break;
          case 'timer':
            startOrStop();
            break;
          case 'today':
            toToday();
            break;
        }
      },
      [tick, startOrStop, toToday],
    );
    return (
      <Row
        tile={<Tick done={done} label={tickLabel} onPress={tick} testID="task-tick" />}
        title={task.title}
        titleAccessory={
          marks.length > 0 ? (
            <View style={styles.marks}>
              {task.starred ? <Icon name="star" size={14} color={colors.accent} /> : null}
              {repeats ? <Icon name="repeat" size={14} color={colors.secondaryText} /> : null}
            </View>
          ) : undefined
        }
        subtitle={parts.join(' · ') || undefined}
        subtitleWraps
        dimmed={done}
        trailing={
          done ? undefined : movable ? (
            <Pill tone="quiet" label={t('tasks.toToday')} onPress={toToday} />
          ) : (
            <Pill
              tone={running ? 'primary' : 'quiet'}
              icon={running ? 'square' : 'play'}
              label={running ? t('time.stop') : t('time.startShort')}
              onPress={startOrStop}
            />
          )
        }
        chevron={false}
        onPress={() => onOpen(task)}
        accessibilityLabel={[task.title, ...marks, ...parts].join(', ')}
        accessibilityState={done ? {checked: true} : undefined}
        accessibilityActions={[
          {name: 'tick', label: tickLabel},
          ...(movable ? [{name: 'today', label: t('tasks.toToday')}] : []),
          ...(done ? [] : [{name: 'timer', label: running ? t('time.stop') : t('time.start')}]),
        ]}
        onAccessibilityAction={onAction}
        testID={`task-${task.id}`}
      />
    );
  },
);

const styles = StyleSheet.create({
  marks: {flexDirection: 'row', gap: 4, alignItems: 'center'},
});
