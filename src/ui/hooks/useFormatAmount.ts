import {useCallback} from 'react';
import {useAppSelector} from '../../store/hooks';
import {selectCurrencyCode, selectCurrencySymbol} from '../../store/slices/currencyDataSlice';
import {amountsHiddenPreference, hideFigure} from '../../platform/hiddenAmounts';
import {formatAmountWithSymbol, formatCurrency} from '../../platform/numberFormat';
import {usePreference} from './usePreference';

/**
 * Hook that returns a locale-aware currency formatting function.
 * Handles symbol placement, grouping, and decimal precision automatically.
 *
 * Usage:
 *   const formatAmount = useFormatAmount();
 *   <Text>{formatAmount(12400)}</Text>
 *   // en-US + USD → "$12,400"
 *   // ru-RU + RUB → "12 400 ₽"
 *   // en-IN + INR → "₹12,400"
 *
 * While amounts are hidden it writes dots for the figure. `evenHidden` is for where a sum is being
 * entered or sent: a form, and a report that is shared.
 */
export const useFormatAmount = ({evenHidden = false}: {evenHidden?: boolean} = {}) => {
  const hides = usePreference(amountsHiddenPreference) && !evenHidden;
  const currencyCode = useAppSelector(selectCurrencyCode);
  const currencySymbol = useAppSelector(selectCurrencySymbol);

  const formatAmount = useCallback(
    (amount: number): string => {
      // Legacy rows have a symbol but no code — placement is undecidable
      // without a code, so keep the historical prefix.
      const written = currencyCode
        ? formatAmountWithSymbol(amount, currencyCode)
        : `${currencySymbol}${formatCurrency(amount)}`;
      return hides ? hideFigure(written) : written;
    },
    [currencyCode, currencySymbol, hides],
  );

  return formatAmount;
};
