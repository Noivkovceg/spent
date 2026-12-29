import {useCallback, useEffect} from 'react';
import {countRecordsUpTo} from '../../../data/services/recordCount';
import {isBackupReminderDue, RECORDS_WORTH_KEEPING} from '../../../domain/backupReminder';
import {afterInteractions} from '../../../platform/afterInteractions';
import {
  autoBackupLastAtPreference,
  autoBackupOnPreference,
  savedBackupAtPreference,
} from '../../../platform/backupPreferences';
import {
  backupReminderEnoughPreference,
  backupReminderFewOnPreference,
  backupReminderNotNowOnPreference,
  backupReminderNotNowTimesPreference,
} from '../../../platform/backupReminder';
import {logRejection} from '../../../platform/errorLog';
import {useToday} from '../../../ui/hooks/useFreshWhileFocused';
import {usePreference} from '../../../ui/hooks/usePreference';
import {useProFeature} from '../../../ui/hooks/useProFeature';

/**
 * Whether Today says that the records are only on this phone, and the "Not now" to it. The records are
 * counted after the page is drawn, at most once a day, and never again once there were enough.
 */
export const useBackupReminder = (): {shown: boolean; notNow: () => void} => {
  const today = useToday();
  const offered = useProFeature('cloudBackup');
  const on = usePreference(autoBackupOnPreference);
  const lastFileAt = Math.max(usePreference(autoBackupLastAtPreference), usePreference(savedBackupAtPreference));
  const notNowTimes = usePreference(backupReminderNotNowTimesPreference);
  const notNowOn = usePreference(backupReminderNotNowOnPreference);
  const enough = usePreference(backupReminderEnoughPreference);
  const fewOn = usePreference(backupReminderFewOnPreference);
  const due = offered && isBackupReminderDue({on, lastFileAt, notNowTimes, notNowOn}, today);
  const toCount = due && !enough && fewOn !== today;

  useEffect(() => {
    if (!toCount) {
      return undefined;
    }
    const count = async () => {
      if ((await countRecordsUpTo(RECORDS_WORTH_KEEPING)) < RECORDS_WORTH_KEEPING) {
        backupReminderFewOnPreference.set(today);
      } else {
        backupReminderEnoughPreference.set(true);
      }
    };
    const work = afterInteractions(() => logRejection(count()));
    return () => work.cancel();
  }, [toCount, today]);

  const notNow = useCallback(() => {
    backupReminderNotNowTimesPreference.set(backupReminderNotNowTimesPreference.get() + 1);
    backupReminderNotNowOnPreference.set(today);
  }, [today]);
  return {shown: due && enough, notNow};
};
