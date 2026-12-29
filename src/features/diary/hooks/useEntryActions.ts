import {useCallback} from 'react';
import {Share} from 'react-native';
import {useTranslation} from 'react-i18next';
import {sharePhotos} from '../../../data/photos';
import {deleteDiaryEntry, setDiaryArchived, updateDiaryEntry} from '../../../data/services/diaryService';
import {entryAsText, nameOfEntry, type DiaryEntry} from '../../../domain/diary';
import {navigate} from '../../../platform/navigationUtils';
import {logRejection} from '../../../platform/errorLog';
import {useUndo} from '../../../ui/context/UndoContext';
import {useEntryName} from '../../../ui/hooks/useEntryName';
import {useReportFailure} from '../../../ui/hooks/useReportFailure';
import type {RowExtraAction} from '../../../ui/hooks/useRowActions';

/** The longest a task's name may be (expenseDescriptionSchema). */
const TASK_NAME = 50;
/** What the strip at the bottom has room for. */
const NAME_SHOWN = 24;

const brief = (name: string): string => (name.length > NAME_SHOWN ? `${name.slice(0, NAME_SHOWN).trim()}…` : name);

/** What can be done to an entry besides writing in it. `leaving`: from its own page, which then closes. */
export const useEntryActions = (leaving = false) => {
  const {t} = useTranslation();
  const {offer} = useUndo();
  const reportFailure = useReportFailure('diary.saveFailed');
  const nameOf = useEntryName();

  const pin = useCallback(
    async (entry: DiaryEntry) => {
      try {
        await updateDiaryEntry(entry.id, {pinned: !entry.pinned});
      } catch (error) {
        await reportFailure(error);
      }
    },
    [reportFailure],
  );

  const archive = useCallback(
    async (entry: DiaryEntry) => {
      const {id, archivedAt, pinned} = entry;
      try {
        await setDiaryArchived(id, archivedAt === null ? Date.now() : null);
        const message = archivedAt === null ? t('diary.archived') : t('diary.broughtBack');
        offer({
          message,
          undoLabel: t('common.undo'),
          announce: message,
          undo: async () => {
            await setDiaryArchived(id, archivedAt);
            await updateDiaryEntry(id, {pinned});
          },
          onFailed: reportFailure,
          leaving,
        });
      } catch (error) {
        await reportFailure(error);
      }
    },
    [leaving, offer, reportFailure, t],
  );

  /** Not gone until the strip is: Undo keeps it as it was. */
  const remove = useCallback(
    (entry: DiaryEntry) => {
      const message = t('diary.deleted', {name: brief(nameOf(entry))});
      offer({
        message,
        undoLabel: t('common.undo'),
        announce: message,
        hides: entry.id,
        commit: () => deleteDiaryEntry(entry.id),
        onFailed: reportFailure,
        leaving,
      });
    },
    [leaving, nameOf, offer, reportFailure, t],
  );

  /** Everything but deleting, as a menu lists it. */
  const actionsFor = useCallback(
    (entry: DiaryEntry): RowExtraAction[] => [
      ...(entry.archivedAt === null
        ? [
            {
              name: 'pin',
              label: entry.pinned ? t('diary.unpin') : t('diary.pin'),
              icon: 'pin' as const,
              onPress: () => logRejection(pin(entry)),
            },
          ]
        : []),
      {
        name: 'archive',
        label: entry.archivedAt === null ? t('diary.archive') : t('diary.bringBack'),
        icon: entry.archivedAt === null ? 'archive' : 'rotate-ccw',
        onPress: () => logRejection(archive(entry)),
      },
      {
        name: 'task',
        label: t('diary.makeTask'),
        icon: 'list-checks',
        onPress: () => navigate('TaskScreen', {title: nameOfEntry(entry).slice(0, TASK_NAME).trim()}),
      },
      {
        name: 'share',
        label: t('common.share'),
        icon: 'share-2',
        onPress: () => {
          const words = entryAsText(entry);
          logRejection(
            entry.photos.length > 0
              ? sharePhotos(
                  entry.photos.map(photo => photo.name),
                  words,
                  t('common.share'),
                )
              : Share.share({message: words}),
          );
        },
      },
    ],
    [archive, pin, t],
  );

  return {pin, archive, remove, actionsFor};
};
