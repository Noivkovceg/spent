import {useCallback} from 'react';
import {getAppKinds, setAppKind} from '../../../data/services/appKindService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import type {AppKind} from '../../../domain/appKinds';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {useReportSaveFailure} from '../../../ui/hooks/useReportFailure';
import {useFreshRead} from '../../../ui/hooks/useFreshRead';

const TABLES: readonly WatchedTable[] = ['app_kinds'];

/** What the user said their apps are for, null until it is read; and how to say it. */
export const useAppKinds = () => {
  const userId = useAppSelector(selectUserId);
  const reportSaveFailure = useReportSaveFailure('screenTime.kindFailed');
  const load = useCallback(async () => (userId ? getAppKinds(userId) : null), [userId]);
  const said = useFreshRead(load, TABLES);
  const say = useCallback(
    (app: string, kind: AppKind) => {
      setAppKind(userId, app, kind).catch(reportSaveFailure);
    },
    [userId, reportSaveFailure],
  );
  return {said, say};
};
