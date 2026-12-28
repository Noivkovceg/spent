import {useCallback, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {correctBlock, createBlock, deleteBlock, updateBlock} from '../../../data/services/blockService';
import {momentOfMinute, ruleSpanOn, type BlockData, type BlockRuleData} from '../../../domain/blocks';
import {endAfter, startNear} from '../../../domain/blockTimes';
import {minuteOf} from '../../../domain/dayLayout';
import {HOUR_MS} from '../../../domain/time';
import type {IsoDay} from '../../../domain/types';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {useUndo} from '../../../ui/context/UndoContext';
import {useCategoryChoice} from '../../../ui/hooks/useCategoryChoice';
import {leaveSaved} from '../../../ui/hooks/useDiscardGuard';
import {useReportFailure, useReportSaveFailure} from '../../../ui/hooks/useReportFailure';
import {freshColor} from '../blockColors';

const NINE = 9 * 60;

/** One day's block: a line of the schedule on that day, one added to that day alone, or a new one. */
export interface BlockSubject {
  /** The line of the schedule it comes from. */
  rule: BlockRuleData | null;
  /** What was said about it, or the single one itself. */
  block: BlockData | null;
  rules: readonly BlockRuleData[];
}

/** What a block really was on `day`: its times, and for one of that day alone its name and colour too. */
export const useBlockForm = (day: IsoDay, {rule, block, rules}: BlockSubject, startMinute = NINE) => {
  const {t} = useTranslation();
  const userId = useAppSelector(selectUserId);
  const {offer} = useUndo();
  const planned = rule ? ruleSpanOn(rule, day) : null;
  const [opening] = useState(() => {
    const start = momentOfMinute(day, startMinute);
    return block
      ? {startAt: block.startAt, endAt: block.endAt}
      : planned
        ? {startAt: planned.start, endAt: planned.end}
        : {startAt: start, endAt: start + HOUR_MS};
  });
  const [title, setTitle] = useState(block?.title ?? rule?.title ?? '');
  const [color, setColor] = useState(() => block?.color ?? rule?.color ?? freshColor(rules.map(one => one.color)));
  const category = useCategoryChoice(title, block?.categoryId ?? rule?.categoryId ?? null, Boolean(block ?? rule));
  const [startAt, setStartAt] = useState(opening.startAt);
  const [endMinute, setEndMinute] = useState(() => minuteOf(opening.endAt));
  // The first such time after the start, so an end can never come before it.
  const endAt = endAfter(startAt, endMinute);
  const pickStart = useCallback(
    (minute: number) => setStartAt(startNear(day, minute, planned?.start ?? opening.startAt)),
    [day, planned?.start, opening.startAt],
  );

  const reportSaveFailure = useReportSaveFailure('schedule.saveFailed');
  const reportFailure = useReportFailure('schedule.saveFailed');
  const busy = useRef(false);
  /** Writes once, then leaves the page; with `undo`, the page it returns to offers to take it back. */
  const doAndLeave = useCallback(
    async (write: () => Promise<{message: string; undo: () => Promise<void>} | null>) => {
      if (busy.current) {
        return;
      }
      busy.current = true;
      try {
        const done = await write();
        if (done) {
          const {message, undo} = done;
          offer({
            message,
            undoLabel: t('common.undo'),
            announce: message,
            undo,
            onFailed: reportFailure,
            leaving: true,
          });
        }
      } catch (error) {
        busy.current = false;
        await reportSaveFailure(error);
        return;
      }
      leaveSaved();
    },
    [offer, t, reportFailure, reportSaveFailure],
  );

  const {categoryId} = category;
  const save = () =>
    doAndLeave(async () => {
      if (!rule) {
        const fields = {title, categoryId, color, startAt, endAt};
        await (block ? updateBlock(block.id, fields) : createBlock(userId, {...fields, day}));
      } else if (planned && startAt === planned.start && endAt === planned.end) {
        // As planned after all: nothing is left to say about this day.
        await (block ? deleteBlock(block.id) : undefined);
      } else {
        await correctBlock(rule.id, day, {startAt, endAt});
      }
      return null;
    });

  /** Puts back what was said about the day before. */
  const sayAgain = async (ruleId: string, id: string) => {
    if (block) {
      await correctBlock(ruleId, day, block);
    } else {
      await deleteBlock(id);
    }
  };

  const skip = () =>
    doAndLeave(async () => {
      if (!rule || !planned) {
        return null;
      }
      const id = await correctBlock(rule.id, day, {startAt: planned.start, endAt: planned.end, skipped: true});
      return {
        message: t('schedule.didNotHappenDone', {title, day: formatDisplayDate(day, 'weekdayDayMonth')}),
        undo: () => sayAgain(rule.id, id),
      };
    });

  const backToPlan = () =>
    doAndLeave(async () => {
      if (!rule || !block) {
        return null;
      }
      await deleteBlock(block.id);
      return {message: t('schedule.backToPlanDone', {title}), undo: () => sayAgain(rule.id, block.id)};
    });

  const remove = () =>
    doAndLeave(async () => {
      if (!block) {
        return null;
      }
      await deleteBlock(block.id);
      return {
        message: t('schedule.deleteBlockDone', {title: block.title}),
        undo: async () => {
          await createBlock(userId, block);
        },
      };
    });

  /** One more of a kind there is already: called and coloured the same, so the report counts them together. */
  const beLike = (like: BlockRuleData) => {
    setTitle(like.title);
    setColor(like.color);
    category.settle(like.categoryId);
  };

  return {
    title,
    setTitle,
    color,
    setColor,
    category,
    startAt,
    pickStart,
    endAt,
    setEndMinute,
    planned,
    save,
    skip,
    backToPlan,
    remove,
    beLike,
  };
};
