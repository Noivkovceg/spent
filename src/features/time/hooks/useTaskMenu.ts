import {useCallback} from 'react';
import {useTranslation} from 'react-i18next';
import {SheetManager} from 'react-native-actions-sheet';
import {updateTask} from '../../../data/services/taskService';
import {shiftIsoDay} from '../../../domain/dates';
import type {TaskData} from '../../../domain/time';
import {logRejection} from '../../../platform/errorLog';
import {navigate} from '../../../platform/navigationUtils';
import {useToday} from '../../../ui/hooks/useFreshWhileFocused';
import {useReportFailure} from '../../../ui/hooks/useReportFailure';
import type {RowExtraAction} from '../../../ui/hooks/useRowActions';
import {useMoveTasks} from './useMoveTasks';
import {useRemoval} from './useRemoval';

/** What a page does with a task already: a press on its row's buttons. */
interface TaskHandlers {
  onTick: (task: TaskData) => void;
  onStart: (task: TaskData) => void;
  onStop: (entryId: string) => void;
}

/** A task held down: everything that can be done with it, in one menu. */
export const useTaskMenu = ({onTick, onStart, onStop}: TaskHandlers) => {
  const {t} = useTranslation();
  const today = useToday();
  const {moveToToday, moveToTomorrow} = useMoveTasks();
  const {removeTask} = useRemoval();
  const reportFailure = useReportFailure('tasks.saveFailed');
  return useCallback(
    (task: TaskData, runningEntryId?: string) => {
      const done = task.doneAt !== null;
      const running = runningEntryId !== undefined;
      const open: RowExtraAction[] = done
        ? []
        : [
            {
              name: 'timer',
              label: running ? t('time.stop') : t('time.start'),
              icon: running ? 'square' : 'play',
              onPress: () => (running ? onStop(runningEntryId) : onStart(task)),
            },
            ...(task.plannedDay === today
              ? []
              : [
                  {
                    name: 'today',
                    label: t('tasks.toToday'),
                    icon: 'calendar-check' as const,
                    onPress: () => logRejection(moveToToday([task])),
                  },
                ]),
            ...(task.plannedDay === shiftIsoDay(today, 1)
              ? []
              : [
                  {
                    name: 'tomorrow',
                    label: t('tasks.toTomorrow'),
                    icon: 'arrow-right' as const,
                    onPress: () => logRejection(moveToTomorrow([task])),
                  },
                ]),
            {
              name: 'star',
              label: task.starred ? t('tasks.unstar') : t('tasks.star'),
              icon: 'star',
              onPress: () => logRejection(updateTask(task.id, {starred: !task.starred}).catch(reportFailure)),
            },
          ];
      void SheetManager.show('row-actions-sheet', {
        payload: {
          title: task.title,
          onEdit: () => navigate('TaskScreen', {taskId: task.id}),
          onDelete: () => removeTask(task),
          extraActions: [
            {
              name: 'tick',
              label: done ? t('tasks.menuOpen') : t('tasks.menuDone'),
              icon: done ? 'rotate-ccw' : 'check',
              onPress: () => onTick(task),
            },
            ...open,
          ],
        },
      });
    },
    [moveToToday, moveToTomorrow, onStart, onStop, onTick, removeTask, reportFailure, t, today],
  );
};
