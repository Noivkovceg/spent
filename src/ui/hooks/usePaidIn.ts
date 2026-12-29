import {useCallback, useEffect, useMemo, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {SheetManager} from 'react-native-actions-sheet';
import currencies from '../../../assets/jsons/currencies.json';
import {useAppSelector} from '../../store/hooks';
import {selectUserId} from '../../store/slices/userIdSlice';
import {getUsedCurrencies, type UsedCurrency} from '../../data/services/paidInService';
import {convertPaid, paidInOf} from '../../domain/paidIn';
import type {PaidIn} from '../../domain/types';
import {getCurrencyDecimals} from '../../platform/currencyLocale';
import {appendErrorLog} from '../../platform/errorLog';
import {useCurrency} from './useCurrency';

/** Offered straight after the user's own and the ones they have used: the rest is a search away. */
const OFTEN_USED = ['USD', 'EUR', 'RUB'];

/** The currency and the rate as the form holds them; '' is the user's own currency, and no rate typed. */
export interface PaidInFields {
  currency: string;
  rate: string;
}

const NONE: PaidInFields = {currency: '', rate: ''};

/**
 * Paying, or being paid, in another currency (schema v9). The entry is always counted in the user's
 * own: the form asks what one of the other is worth and converts. The app asks no one for rates, so the rate
 * is the user's; the last one they gave a currency comes back with it.
 *
 * `saved`: what the entry being edited was paid in. `carried`: the add form's other side.
 */
export const usePaidIn = (saved?: PaidIn | null, carried?: Partial<PaidInFields>) => {
  const {t} = useTranslation();
  const userId = useAppSelector(selectUserId);
  const {code: ownCode} = useCurrency();
  const [fields, setFields] = useState<PaidInFields>(() => {
    if (carried?.currency) {
      return {currency: carried.currency, rate: carried.rate ?? ''};
    }
    return saved ? {currency: saved.currency, rate: String(saved.rate)} : NONE;
  });
  const [used, setUsed] = useState<readonly UsedCurrency[]>([]);
  useEffect(() => {
    if (!userId) {
      return;
    }
    let live = true;
    getUsedCurrencies(userId)
      .then(found => {
        if (live) {
          setUsed(found);
        }
      })
      // Without them the picker still lists every currency, and the rate is typed once more.
      .catch((error: unknown) => appendErrorLog(error, false));
    return () => {
      live = false;
    };
  }, [userId]);

  const currency = useMemo(
    () => currencies.find(({code}) => code === fields.currency && code !== ownCode),
    [fields.currency, ownCode],
  );

  const pick = useCallback(() => {
    void SheetManager.show('currency-picker-sheet', {
      payload: {
        title: t('paidIn.pickTitle'),
        selectedCurrency: currencies.find(({code}) => code === (currency?.code ?? ownCode)),
        first: [ownCode, ...used.map(one => one.currency), ...OFTEN_USED],
        closeOnPick: true,
        onSelect: ({code}) =>
          setFields(before => {
            if (code === ownCode) {
              return NONE;
            }
            const last = used.find(one => one.currency === code);
            return before.currency === code ? before : {currency: code, rate: last ? String(last.rate) : ''};
          }),
      },
    });
  }, [t, currency, ownCode, used]);

  /** Back to the user's own currency, with no rate. */
  const reset = useCallback(() => setFields(NONE), []);

  const setRate = useCallback((rate: string) => setFields(before => ({...before, rate})), []);

  /** What was handed over for the amount typed; null in the user's own currency, or while it is not known. */
  const paidIn = useCallback(
    (typed: string): PaidIn | null => (currency ? paidInOf(currency.code, Number(typed), Number(fields.rate)) : null),
    [currency, fields.rate],
  );

  /** The amount typed, in the user's own currency; NaN while the rate is missing. */
  const inOwn = useCallback(
    (typed: string): number => {
      if (!currency) {
        return Number(typed);
      }
      const paid = paidIn(typed);
      return paid ? convertPaid(paid, getCurrencyDecimals(ownCode)) : Number.NaN;
    },
    [currency, paidIn, ownCode],
  );

  return useMemo(
    () => ({
      /** The other currency, or undefined while it is the user's own. */
      currency,
      ownCode,
      /** For the discard guard and the switch to the form's other side. */
      fields: currency ? fields : NONE,
      rate: fields.rate,
      setRate,
      reset,
      pick,
      paidIn,
      inOwn,
    }),
    [currency, ownCode, fields, setRate, reset, pick, paidIn, inOwn],
  );
};

export type PaidInChoice = ReturnType<typeof usePaidIn>;
