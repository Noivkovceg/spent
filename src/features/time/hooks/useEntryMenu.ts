import {useCallback} from 'react';
import {useTranslation} from 'react-i18next';
import {SheetManager} from 'react-native-actions-sheet';
import {canGoOn, type TimeEntryData} from '../../../domain/time';
import {logRejection} from '../../../platform/errorLog';
import {navigate} from '../../../platform/navigationUtils';
import type {RowExtraAction} from '../../../ui/hooks/useRowActions';
import {useRemoval} from './useRemoval';
import type {useTimerActions} from './useTimerActions';

/** A stretch of time held down: everything that can be done with it, in one menu. */
export const useEntryMenu = ({
  start,
  stop,
  goOn,
}: Pick<ReturnType<typeof useTimerActions>, 'start' | 'stop' | 'goOn'>) => {
  const {t} = useTranslation();
  const {removeEntry} = useRemoval();
  return useCallback(
    (entry: TimeEntryData) => {
      const {id, title, taskId, categoryId} = entry;
      const timer: RowExtraAction | null =
        entry.endAt === null
          ? {name: 'timer', label: t('time.stop'), icon: 'square', onPress: () => logRejection(stop(id))}
          : canGoOn(entry, Date.now())
            ? {name: 'timer', label: t('time.goOn'), icon: 'play', onPress: () => logRejection(goOn(entry))}
            : title === ''
              ? null
              : {
                  name: 'timer',
                  label: t('time.startAgain'),
                  icon: 'play',
                  onPress: () => logRejection(start(taskId ? {taskId} : {title, categoryId})),
                };
      void SheetManager.show('row-actions-sheet', {
        payload: {
          title: title || t('time.noName'),
          onEdit: () => navigate('TimeEntryScreen', {entryId: id}),
          onDelete: () => logRejection(removeEntry(entry)),
          extraActions: timer ? [timer] : [],
        },
      });
    },
    [goOn, removeEntry, start, stop, t],
  );
};
