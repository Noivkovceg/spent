import {useCallback, useMemo, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {createBlockRule, endBlockRule, getBlockRules, type BlockRuleFields} from '../../../data/services/blockService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import type {BlockRuleData} from '../../../domain/blocks';
import type {IsoDay} from '../../../domain/types';
import {EVERY_DAY, WORK_DAYS} from '../../../domain/weekdays';
import {appendErrorLog} from '../../../platform/errorLog';
import {useUndo} from '../../../ui/context/UndoContext';
import {useFreshWhileFocused} from '../../../ui/hooks/useFreshWhileFocused';
import {useReportFailure} from '../../../ui/hooks/useReportFailure';
import {BLOCK_COLORS} from '../blockColors';

const TABLES: readonly WatchedTable[] = ['block_rules'];

export type ExampleKey = 'sleep' | 'there' | 'work' | 'back';

/** A block most weeks have, ready to be added and then adjusted. */
export interface WeekExample {
  key: ExampleKey;
  /** What it is called in the list to pick from: the two ways to work have one name once they are blocks. */
  label: string;
  fields: BlockRuleFields;
}

const HOUR = 60;

/** The lines of the weekly schedule that hold from today on, earliest first; null until they are read. */
export const useWeekPlan = (today: IsoDay) => {
  const {t} = useTranslation();
  const userId = useAppSelector(selectUserId);
  const {offer} = useUndo();
  const reportFailure = useReportFailure('schedule.saveFailed');
  const [rules, setRules] = useState<readonly BlockRuleData[] | null>(null);
  const request = useRef(0);
  const read = useCallback(() => {
    if (!userId) {
      return;
    }
    const mine = ++request.current;
    getBlockRules(userId)
      .then(found => {
        if (mine === request.current) {
          setRules(found);
        }
      })
      .catch((error: unknown) => appendErrorLog(error, false));
  }, [userId]);
  useFreshWhileFocused(read, TABLES);

  const current = useMemo(
    () => rules?.filter(rule => rule.untilDay === null || rule.untilDay >= today) ?? null,
    [rules, today],
  );

  const examples = useMemo((): readonly WeekExample[] => {
    const make = (
      key: ExampleKey,
      label: string,
      title: string,
      color: string,
      days: number,
      startMinute: number,
      endMinute: number,
    ): WeekExample => ({key, label, fields: {title, categoryId: null, color, days, startMinute, endMinute}});
    const commute = t('schedule.exampleCommute');
    const {sleep, commute: way, work} = BLOCK_COLORS;
    return [
      make('sleep', t('schedule.exampleSleep'), t('schedule.exampleSleep'), sleep, EVERY_DAY, 23 * HOUR, 7 * HOUR),
      make('there', t('schedule.exampleThere'), commute, way, WORK_DAYS, 8 * HOUR, 9 * HOUR),
      make('work', t('schedule.exampleWork'), t('schedule.exampleWork'), work, WORK_DAYS, 9 * HOUR, 18 * HOUR),
      make('back', t('schedule.exampleBack'), commute, way, WORK_DAYS, 18 * HOUR, 19 * HOUR),
    ];
  }, [t]);

  const adding = useRef(false);
  const addExamples = useCallback(
    async (picked: readonly WeekExample[]) => {
      if (adding.current) {
        return;
      }
      adding.current = true;
      const made: string[] = [];
      const takeBack = async () => {
        for (const id of made) {
          await endBlockRule(id, today);
        }
      };
      try {
        for (const {fields} of picked) {
          made.push(await createBlockRule(userId, fields, today));
        }
        const message = t('schedule.blocksAdded', {count: made.length});
        offer({message, undoLabel: t('common.undo'), announce: message, undo: takeBack, onFailed: reportFailure});
      } catch (error) {
        await reportFailure(error);
      } finally {
        adding.current = false;
      }
    },
    [userId, today, t, offer, reportFailure],
  );

  return {rules: current, examples, addExamples};
};
