import {useMemo} from 'react';
import {useTranslation} from 'react-i18next';
import {useFormatAmount} from '../../../ui/hooks/useFormatAmount';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';
import {useTimeCategories} from '../../../ui/hooks/useTimeCategories';
import type {Say} from '../findingText';

/** How the review writes figures and names: the user's currency, language and categories. */
export const useSay = (): Say => {
  const {t} = useTranslation();
  const amount = useFormatAmount();
  const length = useFormatDuration();
  const categoryOf = useTimeCategories();
  return useMemo(
    () => ({t, amount, length, category: id => categoryOf(id)?.name ?? t('timeReport.noCategory')}),
    [t, amount, length, categoryOf],
  );
};
