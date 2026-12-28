import {useCallback, useMemo} from 'react';
import {useTranslation} from 'react-i18next';
import {useAppSelector} from '../../store/hooks';
import {selectCategoryData} from '../../store/slices/categoryDataSlice';
import {displayCategoryName} from '../../i18n/displayNames';
import type {CategoryRef} from '../../domain/types';

/** Finds the category a task or a stretch of time is drawn with; undefined when it has none, or it is gone. */
export const useTimeCategories = (): ((id: string | null) => CategoryRef | undefined) => {
  const {t} = useTranslation();
  const categories = useAppSelector(selectCategoryData);
  const byId = useMemo(
    () =>
      new Map(
        categories.map((category): [string, CategoryRef] => [
          category.id,
          {
            id: category.id,
            name: displayCategoryName(category.name, t),
            icon: category.icon,
            color: category.color,
          },
        ]),
      ),
    [categories, t],
  );
  return useCallback((id: string | null) => (id === null ? undefined : byId.get(id)), [byId]);
};
