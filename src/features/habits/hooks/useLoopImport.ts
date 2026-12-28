import {useCallback, useRef, useState} from 'react';
import {Linking} from 'react-native';
import {useTranslation} from 'react-i18next';
import RNFS from 'react-native-fs';
import {errorCodes, isErrorWithCode, pick, types} from '@react-native-documents/picker';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {MAX_IMPORT_BYTES, readPickedFile} from '../../../data/backup/import/loadBackupFile';
import {readLoopBackup, type LoopHabit} from '../../../data/backup/loop/loopHabits';
import {bringHabits, type BroughtHabits} from '../../../data/services/habitImport';
import {getHabits} from '../../../data/services/habitService';
import {titleKey} from '../../../domain/titleKey';
import {appendErrorLog, logRejection} from '../../../platform/errorLog';
import {requestStoragePermission} from '../../../platform/storagePermission';
import {useDialog} from '../../../ui/context/DialogContext';
import {useAskForReminders} from './useAskForReminders';

const MB = 1024 * 1024;

/** A habit in the picked file. */
export interface FoundHabit {
  key: string;
  habit: LoopHabit;
  /** One of this name is here already: only the days it lacks are added. */
  known: boolean;
}

type ImportState =
  | {step: 'choose'; refusal: string | null}
  | {step: 'reading'}
  | {step: 'found'; found: readonly FoundHabit[]; days: number}
  | {step: 'bringing'; found: readonly FoundHabit[]; days: number}
  | {step: 'done'; brought: BroughtHabits};

/** Habits from Loop: pick its backup, see what is in it, then bring it in. Nothing changes before the last step. */
export const useLoopImport = () => {
  const {t} = useTranslation();
  const {showDialog} = useDialog();
  const userId = useAppSelector(selectUserId);
  const askForReminders = useAskForReminders();
  const [state, setState] = useState<ImportState>({step: 'choose', refusal: null});
  const busy = useRef(false);
  const refuse = useCallback((refusal: string) => setState({step: 'choose', refusal}), []);

  const read = useCallback(async () => {
    if (!(await requestStoragePermission())) {
      const confirmed = await showDialog({
        type: 'warning',
        message: t('existingUser.storagePermissionRequired'),
        okLabel: t('common.openSettings'),
      });
      if (confirmed) {
        logRejection(Linking.openSettings());
      }
      return;
    }
    let picked;
    try {
      [picked] = await pick({type: [types.allFiles], allowMultiSelection: false});
    } catch (error) {
      if (isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED) {
        return;
      }
      throw error;
    }
    setState({step: 'reading'});
    const file = await readPickedFile(
      {uri: picked.uri, name: picked.name, size: picked.size, error: picked.error},
      (path, encoding) => RNFS.readFile(path, encoding),
    );
    if (!file.ok) {
      if (file.reason === 'tooLarge') {
        refuse(
          t('habits.fileTooLarge', {
            sizeMb: Math.round((file.sizeBytes ?? 0) / MB),
            maxMb: MAX_IMPORT_BYTES / MB,
          }),
        );
        return;
      }
      appendErrorLog(
        file.reason === 'unreadable' ? file.cause : new Error('loop import: the picker returned an undecodable uri'),
        false,
      );
      refuse(file.reason === 'unreadable' ? t('existingUser.fileUnreadable') : t('existingUser.invalidFilePath'));
      return;
    }
    const loop = readLoopBackup(file.base64);
    if (!loop.ok) {
      if (loop.cause !== undefined) {
        appendErrorLog(loop.cause, false);
      }
      refuse(
        loop.reason === 'csvExport'
          ? t('habits.fileIsCsv')
          : loop.reason === 'damaged'
            ? t('habits.fileDamaged')
            : t('habits.fileNotLoop'),
      );
      return;
    }
    if (loop.habits.length === 0) {
      refuse(t('habits.fileEmpty'));
      return;
    }
    const here = new Set((await getHabits(userId, true)).map(({title}) => titleKey(title)));
    setState({
      step: 'found',
      found: loop.habits.map((habit, i) => ({key: String(i), habit, known: here.has(titleKey(habit.fields.title))})),
      days: loop.habits.reduce((sum, {days}) => sum + days.length, 0),
    });
  }, [refuse, showDialog, t, userId]);

  /** One thing at a time: a second tap while the picker opens or the days are written does nothing. */
  const once = useCallback(async (work: () => Promise<void>, failed: string) => {
    if (busy.current) {
      return;
    }
    busy.current = true;
    try {
      await work();
    } catch (error) {
      appendErrorLog(error, false);
      setState({step: 'choose', refusal: failed});
    } finally {
      busy.current = false;
    }
  }, []);

  const choose = useCallback(() => once(read, t('existingUser.fileUnreadable')), [once, read, t]);
  const bring = useCallback(
    () =>
      once(async () => {
        if (state.step !== 'found') {
          return;
        }
        setState({...state, step: 'bringing'});
        const habits = state.found.map(({habit}) => habit);
        const brought = await bringHabits(userId, habits);
        setState({step: 'done', brought});
        if (brought.habits > 0 && habits.some(({fields, archived}) => fields.reminderMinute !== null && !archived)) {
          await askForReminders();
        }
      }, t('habits.importFailed')),
    [askForReminders, once, state, t, userId],
  );

  return {state, choose, bring};
};
