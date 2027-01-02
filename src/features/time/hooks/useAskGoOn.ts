import {useCallback} from 'react';
import {useTranslation} from 'react-i18next';
import {SLIP_MS} from '../../../domain/time';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {timerGoOnPreference} from '../../../platform/timerPreferences';
import {useDialog} from '../../../ui/context/DialogContext';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';

/** Whether the time since the stop counts (the timer never really stopped), or it goes on from now. */
export type GoOnHow = 'count' | 'fresh';

/**
 * How to go on with something stopped at `endAt`. A stop taken back at once is a slip, and nothing is
 * asked; after a while only the user knows whether it went on, each time or once for all in Settings.
 * Null when they chose neither.
 */
export const useAskGoOn = () => {
  const {t} = useTranslation();
  const {showChoice} = useDialog();
  const formatDuration = useFormatDuration();
  return useCallback(
    async (endAt: number): Promise<GoOnHow | null> => {
      const since = Date.now() - endAt;
      if (since <= SLIP_MS) {
        return 'count';
      }
      const always = timerGoOnPreference.get();
      if (always !== 'ask') {
        return always;
      }
      const answer = await showChoice({
        message: t('time.goOnAsk', {time: formatDisplayDate(new Date(endAt), 'time'), length: formatDuration(since)}),
        okLabel: t('time.goOnCount'),
        cancelLabel: t('time.goOnFresh'),
      });
      return answer === 'dismissed' ? null : answer === 'ok' ? 'count' : 'fresh';
    },
    [formatDuration, showChoice, t],
  );
};
