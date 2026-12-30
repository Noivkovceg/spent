import {useCallback} from 'react';
import {useTranslation} from 'react-i18next';
import {updateTask} from '../../../data/services/taskService';
import {shiftIsoDay, todayIsoDay} from '../../../domain/dates';
import type {TaskData} from '../../../domain/time';
import type {IsoDay} from '../../../domain/types';
import {rerunProducers} from '../../../pro/producers';
import {useUndo} from '../../../ui/context/UndoContext';
import {useReportFailure} from '../../../ui/hooks/useReportFailure';

/** Moves tasks to today or tomorrow, and offers their old days back. */
export const useMoveTasks = () => {
  const {t} = useTranslation();
  const {offer} = useUndo();
  const reportFailure = useReportFailure('tasks.saveFailed');
  const moveTo = useCallback(
    async (tasks: readonly TaskData[], when: 'today' | 'tomorrow') => {
      const day = when === 'today' ? todayIsoDay() : shiftIsoDay(todayIsoDay(), 1);
      const moveAll = async (dayOf: (task: TaskData) => IsoDay | null) => {
        for (const task of tasks) {
          await updateTask(task.id, {plannedDay: dayOf(task)});
        }
        await rerunProducers();
      };
      try {
        await moveAll(() => day);
      } catch (error) {
        await reportFailure(error);
        return;
      }
      const message = t(when === 'today' ? 'tasks.movedToToday' : 'tasks.movedToTomorrow', {count: tasks.length});
      offer({
        message,
        undoLabel: t('tasks.undoMove'),
        announce: message,
        undo: () => moveAll(task => task.plannedDay),
        onFailed: reportFailure,
      });
    },
    [offer, reportFailure, t],
  );
  const moveToToday = useCallback((tasks: readonly TaskData[]) => moveTo(tasks, 'today'), [moveTo]);
  const moveToTomorrow = useCallback((tasks: readonly TaskData[]) => moveTo(tasks, 'tomorrow'), [moveTo]);
  return {moveToToday, moveToTomorrow};
};
