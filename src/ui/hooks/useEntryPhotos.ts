import {useCallback, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {SheetManager} from 'react-native-actions-sheet';
import {hasPhotos, pickPhotos, sharePhotos, takePhoto, type TakenPhotos} from '../../data/photos';
import {MAX_PHOTOS, type DiaryPhoto} from '../../domain/diary';
import {appendErrorLog, logRejection} from '../../platform/errorLog';
import {useDialog} from '../context/DialogContext';
import {useUndo} from '../context/UndoContext';
import {useReportFailure} from '../hooks/useReportFailure';

const codeOf = (error: unknown): unknown =>
  typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;

/**
 * The photos of an entry being written. `now` gives them as they are at that moment: a page of photos can
 * be open for a while.
 */
export const useEntryPhotos = (now: () => readonly DiaryPhoto[], change: (photos: readonly DiaryPhoto[]) => void) => {
  const {t} = useTranslation();
  const {showDialog} = useDialog();
  const {offer} = useUndo();
  const reportFailure = useReportFailure('diary.saveFailed');
  const [busy, setBusy] = useState(false);

  const bring = useCallback(
    async (from: () => Promise<TakenPhotos>) => {
      setBusy(true);
      let trouble: string | null = null;
      try {
        const {photos, failed} = await from();
        if (photos.length > 0) {
          change([...now(), ...photos].slice(0, MAX_PHOTOS));
        }
        trouble = failed > 0 ? t('diary.photosFailed', {count: failed}) : null;
      } catch (error) {
        const none = codeOf(error) === 'noCamera';
        if (!none) {
          appendErrorLog(error, false);
        }
        trouble = none ? t('diary.noCamera') : t('diary.photosFailed', {count: 1});
      }
      setBusy(false);
      if (trouble !== null) {
        await showDialog({type: 'warning', message: trouble});
      }
    },
    [change, now, showDialog, t],
  );

  /** Asks where from: the phone's photos or its camera. */
  const add = useCallback(() => {
    const room = MAX_PHOTOS - now().length;
    if (room <= 0) {
      logRejection(showDialog({type: 'info', message: t('diary.photosFull', {count: MAX_PHOTOS})}));
      return;
    }
    void SheetManager.show('row-actions-sheet', {
      payload: {
        title: t('diary.addPhotos'),
        extraActions: [
          {
            name: 'pick',
            label: t('diary.choosePhotos'),
            icon: 'images',
            onPress: () => logRejection(bring(() => pickPhotos(room))),
          },
          {
            name: 'take',
            label: t('diary.takePhoto'),
            icon: 'camera',
            onPress: () => logRejection(bring(takePhoto)),
          },
        ],
      },
    });
  }, [bring, now, showDialog, t]);

  const remove = useCallback(
    (photo: DiaryPhoto) => {
      const at = now().findIndex(({name}) => name === photo.name);
      change(now().filter(({name}) => name !== photo.name));
      offer({
        message: t('diary.photoRemoved'),
        undoLabel: t('common.undo'),
        announce: t('diary.photoRemoved'),
        // Its file is there until the app is next opened.
        undo: async () => {
          const rest = now();
          change([...rest.slice(0, at), photo, ...rest.slice(at)]);
        },
        onFailed: reportFailure,
      });
    },
    [change, now, offer, reportFailure, t],
  );

  const share = useCallback((photo: DiaryPhoto) => logRejection(sharePhotos([photo.name], '', t('common.share'))), [t]);

  return {
    /** Whether this phone can add any. */
    canAdd: hasPhotos(),
    busy,
    add,
    remove,
    share,
  };
};
