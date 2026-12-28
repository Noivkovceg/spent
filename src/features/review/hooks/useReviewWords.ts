import {useCallback, useEffect, useRef, useState} from 'react';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {updateMonthReview} from '../../../data/services/goalService';
import {logRejection} from '../../../platform/errorLog';
import {rerunProducers} from '../../../pro/producers';
import {useReportFailure} from '../../../ui/hooks/useReportFailure';

interface Words {
  wentWell: string;
  toChange: string;
}

/** How long typing must pause before the words are written. */
const PAUSE_MS = 700;

/**
 * The user's own words about a month, written by themselves shortly after typing stops and when the
 * page is left, so there is no Save to forget. `finish` writes them and closes the review.
 */
export const useReviewWords = (month: string, stored: Words) => {
  const userId = useAppSelector(selectUserId);
  const [words, setWords] = useState<Words>(stored);
  const reportFailure = useReportFailure('review.saveFailed');
  /** What is typed and not yet written. */
  const waiting = useRef<Partial<Words>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const write = useCallback(
    async (patch: {finishedAt?: number} = {}): Promise<boolean> => {
      if (timer.current !== null) {
        clearTimeout(timer.current);
        timer.current = null;
      }
      const typed = waiting.current;
      waiting.current = {};
      const fields = {...typed, ...patch};
      if (Object.keys(fields).length === 0) {
        return true;
      }
      try {
        await updateMonthReview(userId, month, fields);
        return true;
      } catch (error) {
        // Not lost: the next pause, or leaving, tries again, with what was typed since on top.
        waiting.current = {...typed, ...waiting.current};
        await reportFailure(error);
        return false;
      }
    },
    [userId, month, reportFailure],
  );

  const change = useCallback(
    (patch: Partial<Words>) => {
      setWords(was => ({...was, ...patch}));
      waiting.current = {...waiting.current, ...patch};
      if (timer.current !== null) {
        clearTimeout(timer.current);
      }
      timer.current = setTimeout(() => {
        logRejection(write());
      }, PAUSE_MS);
    },
    [write],
  );

  useEffect(
    () => () => {
      logRejection(write());
    },
    [write],
  );

  const finish = useCallback(async (): Promise<boolean> => {
    if (!(await write({finishedAt: Date.now()}))) {
      return false;
    }
    // A finished month is not reminded of.
    await rerunProducers();
    return true;
  }, [write]);

  return {words, change, finish};
};
