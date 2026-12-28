import React, {useCallback} from 'react';
import {Pressable, StyleSheet, type AccessibilityActionEvent} from 'react-native';
import {useTranslation} from 'react-i18next';
import {Row} from '../../../ui/molecules/Row';
import {Icon} from '../../../ui/atoms/Icons';
import {Pill} from '../../../ui/atoms/Pill';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import type {TaskData} from '../../../domain/time';
import type {CategoryRef, IsoDay} from '../../../domain/types';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {RADIUS} from '../../../ui/globalStyles';

interface TaskRowProps {
  task: TaskData;
  category: CategoryRef | undefined;
  today: IsoDay;
  running: boolean;
  onOpen: (task: TaskData) => void;
  onTick: (task: TaskData) => void;
  onStart: (task: TaskData) => void;
  onStop: () => void;
}

/** The round tick at a task's start, a 48 target around a 26 ring. */
const Tick: React.FC<{done: boolean; label: string; onPress: () => void}> = ({done, label, onPress}) => {
  const colors = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="checkbox"
      accessibilityState={{checked: done}}
      accessibilityLabel={label}
      testID="task-tick"
      style={[
        styles.tick,
        done ? {backgroundColor: colors.accent, borderColor: colors.accent} : {borderColor: colors.inputBorder},
      ]}>
      {done ? <Icon name="check" size={16} color={colors.onAccent} strokeWidth={3} /> : null}
    </Pressable>
  );
};

/** One task: tick it off, start its timer, or tap it to change it. */
export const TaskRow: React.FC<TaskRowProps> = React.memo(
  ({task, category, today, running, onOpen, onTick, onStart, onStop}) => {
    const {t} = useTranslation();
    const done = task.doneAt !== null;
    const overdue = !done && task.plannedDay !== null && task.plannedDay < today;
    const when =
      task.plannedDay === null || task.plannedDay === today
        ? ''
        : overdue
          ? t('tasks.overdue', {day: formatDisplayDate(task.plannedDay, 'dayMonth')})
          : formatDisplayDate(task.plannedDay, 'weekdayDayMonth');
    const subtitle = [when, category?.name].filter(Boolean).join(' · ');
    const tick = useCallback(() => onTick(task), [onTick, task]);
    const startOrStop = useCallback(() => (running ? onStop() : onStart(task)), [running, onStop, onStart, task]);
    const tickLabel = done ? t('tasks.markOpen', {title: task.title}) : t('tasks.markDone', {title: task.title});
    const onAction = useCallback(
      (event: AccessibilityActionEvent) => {
        if (event.nativeEvent.actionName === 'tick') {
          tick();
        } else if (event.nativeEvent.actionName === 'timer') {
          startOrStop();
        }
      },
      [tick, startOrStop],
    );
    return (
      <Row
        tile={<Tick done={done} label={tickLabel} onPress={tick} />}
        title={task.title}
        subtitle={subtitle || undefined}
        dimmed={done}
        trailing={
          done ? undefined : (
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
        accessibilityState={done ? {checked: true} : undefined}
        accessibilityActions={[
          {name: 'tick', label: tickLabel},
          ...(done ? [] : [{name: 'timer', label: running ? t('time.stop') : t('time.start')}]),
        ]}
        onAccessibilityAction={onAction}
        testID={`task-${task.id}`}
      />
    );
  },
);

const styles = StyleSheet.create({
  tick: {
    width: 26,
    height: 26,
    borderWidth: 2,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
