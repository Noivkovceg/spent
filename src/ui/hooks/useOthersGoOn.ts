import {useCallback} from 'react';
import {useTranslation} from 'react-i18next';
import {useAppSelector} from '../../store/hooks';
import {selectUserId} from '../../store/slices/userIdSlice';
import {getRunningEntries, stopTimer} from '../../data/services/timeService';
import {useUndo} from '../context/UndoContext';

/**
 * A timer started beside others leaves them running. This says so, once, and stops them for whoever
 * meant to change over; `startedId` is the one just started.
 */
export const useOthersGoOn = (onFailed: (error: unknown) => Promise<void>) => {
  const {t} = useTranslation();
  const userId = useAppSelector(selectUserId);
  const {offer} = useUndo();
  return useCallback(
    async (startedId: string): Promise<void> => {
      const others = (await getRunningEntries(userId)).filter(entry => entry.id !== startedId);
      const [first] = others;
      if (!first) {
        return;
      }
      // Changed over at the start of the new one, not when this was read and pressed.
      const at = Date.now();
      const one = others.length === 1;
      const message = !one
        ? t('time.othersGoOnToo', {total: others.length})
        : first.title
          ? t('time.goesOnToo', {title: first.title})
          : t('time.unnamedGoesOnToo');
      offer({
        message,
        undoText: one ? t('time.stopIt') : t('time.stopThem'),
        undoLabel: one ? t('time.stopOf', {title: first.title || t('time.noName')}) : t('time.stopOthers'),
        announce: message,
        undo: async () => {
          for (const other of others) {
            await stopTimer(userId, at, other.id);
          }
        },
        onFailed,
      });
    },
    [offer, onFailed, t, userId],
  );
};
