import {useCallback, useMemo, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {correctBlock, deleteBlock, getBlockRules, getBlocks, updateBlock} from '../../../data/services/blockService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {placeBlocks, type BlockData, type BlockRuleData, type PlacedBlock} from '../../../domain/blocks';
import {blocksNow, type BlocksNow} from '../../../domain/blockTimes';
import {shiftIsoDay} from '../../../domain/dates';
import {HOUR_MS, MINUTE_MS} from '../../../domain/time';
import type {IsoDay} from '../../../domain/types';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {appendErrorLog} from '../../../platform/errorLog';
import {useUndo} from '../../../ui/context/UndoContext';
import {useFreshWhileFocused, useToday} from '../../../ui/hooks/useFreshWhileFocused';
import {useNow} from '../../../ui/hooks/useNow';
import {useReportFailure} from '../../../ui/hooks/useReportFailure';

const TABLES: readonly WatchedTable[] = ['block_rules', 'blocks'];
/** The next block is worth a line only when it could have begun already. */
const SOON = 2 * HOUR_MS;

interface Rows {
  day: IsoDay;
  rules: readonly BlockRuleData[];
  blocks: readonly BlockData[];
}

/** The time block going on and the one that comes, with one tap to say when it really ended or began. */
export const useBlockNow = (day: IsoDay) => {
  const {t} = useTranslation();
  const userId = useAppSelector(selectUserId);
  const {offer} = useUndo();
  const reportFailure = useReportFailure('schedule.saveFailed');
  const isToday = day === useToday();
  const clock = useNow(isToday ? MINUTE_MS / 2 : null);
  // A block just ended by hand is over now, not at the clock's next step.
  const [tappedAt, setTappedAt] = useState(0);
  const now = Math.max(clock, tappedAt);
  const [rows, setRows] = useState<Rows | null>(null);
  const request = useRef(0);
  const read = useCallback(() => {
    if (!userId || !isToday) {
      return;
    }
    const mine = ++request.current;
    Promise.all([getBlockRules(userId), getBlocks(userId, day, shiftIsoDay(day, 1))])
      .then(([rules, blocks]) => {
        if (mine === request.current) {
          setRows({day, rules, blocks});
        }
      })
      .catch((error: unknown) => appendErrorLog(error, false));
  }, [userId, day, isToday]);
  useFreshWhileFocused(read, TABLES);

  const known = isToday && rows?.day === day ? rows : null;
  // With tomorrow: a night that began today is whole, and the first block of the morning is known.
  const placed = useMemo(
    () => (known ? placeBlocks(known.rules, known.blocks, [day, shiftIsoDay(day, 1)]) : []),
    [known, day],
  );
  const found: BlocksNow = blocksNow(placed, now);
  const next = found.next && found.next.start - now <= SOON ? found.next : null;

  const busy = useRef(false);
  /** Gives a block other times, and offers to put back the ones it had. */
  const retime = useCallback(
    async (block: PlacedBlock, times: {startAt: number; endAt: number}, message: string) => {
      if (busy.current) {
        return;
      }
      busy.current = true;
      const before = {startAt: block.wholeStart, endAt: block.wholeEnd};
      const {ruleId, blockId} = block;
      const set = async (to: typeof before): Promise<string | null> => {
        if (ruleId !== null) {
          return correctBlock(ruleId, block.day, to);
        }
        await (blockId === null ? undefined : updateBlock(blockId, to));
        return null;
      };
      try {
        const said = await set(times);
        setTappedAt(Date.now());
        offer({
          message,
          undoLabel: t('common.undo'),
          announce: message,
          undo: async () => {
            // Nothing was said about this day before: then nothing is again.
            await (blockId === null && said !== null ? deleteBlock(said) : set(before));
          },
          onFailed: reportFailure,
        });
      } catch (error) {
        await reportFailure(error);
      } finally {
        busy.current = false;
      }
    },
    [offer, t, reportFailure],
  );

  const endNow = useCallback(
    (block: PlacedBlock) => {
      const endAt = Math.max(Date.now(), block.wholeStart + MINUTE_MS);
      const time = formatDisplayDate(new Date(endAt), 'time');
      return retime(block, {startAt: block.wholeStart, endAt}, t('schedule.endedNowDone', {title: block.title, time}));
    },
    [retime, t],
  );
  const startNow = useCallback(
    (block: PlacedBlock) => {
      const startAt = Date.now();
      const time = formatDisplayDate(new Date(startAt), 'time');
      return retime(block, {startAt, endAt: block.wholeEnd}, t('schedule.startedNowDone', {title: block.title, time}));
    },
    [retime, t],
  );

  return {now: found.now, next, unplanned: known !== null && known.rules.length === 0, endNow, startNow};
};
