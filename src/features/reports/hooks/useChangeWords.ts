import {useCallback} from 'react';
import {useTranslation} from 'react-i18next';
import type {MoneyPeriods} from '../../../domain/moneyReport';
import {useFormatAmount} from '../../../ui/hooks/useFormatAmount';

/** "TMT 90 less than by this day the month before": a month under way is set beside the same days, and says so. */
export const useChangeWords = () => {
  const {t} = useTranslation();
  const formatAmount = useFormatAmount();
  return useCallback(
    (change: number, {before, wholeBefore}: MoneyPeriods): string => {
      const by = {amount: formatAmount(Math.abs(change))};
      const isCut = before.next !== wholeBefore.next;
      return change === 0
        ? t('moneyReport.same')
        : change > 0
          ? t(isCut ? 'moneyReport.moreByNow' : 'moneyReport.more', by)
          : t(isCut ? 'moneyReport.lessByNow' : 'moneyReport.less', by);
    },
    [t, formatAmount],
  );
};
