import {useCallback} from 'react';
import {useTranslation} from 'react-i18next';
import {nameOfEntry, type DiaryEntry} from '../../domain/diary';

type Named = Pick<DiaryEntry, 'title' | 'body' | 'isList' | 'photos'>;

/** What an entry of the diary is called; one of photos alone is called after them. */
export const useEntryName = (): ((entry: Named) => string) => {
  const {t} = useTranslation();
  return useCallback(entry => nameOfEntry(entry) || t('diary.photoCount', {count: entry.photos.length}), [t]);
};
