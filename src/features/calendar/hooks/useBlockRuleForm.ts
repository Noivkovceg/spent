import {useCallback, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {createBlockRule, endBlockRule, updateBlockRule} from '../../../data/services/blockService';
import type {BlockRuleData} from '../../../domain/blocks';
import type {IsoDay} from '../../../domain/types';
import {NO_DAYS, WORK_DAYS, bitOf, type Weekday} from '../../../domain/weekdays';
import {useDialog} from '../../../ui/context/DialogContext';
import {useCategoryChoice} from '../../../ui/hooks/useCategoryChoice';
import {leaveSaved} from '../../../ui/hooks/useDiscardGuard';
import {useReportSaveFailure} from '../../../ui/hooks/useReportFailure';
import {freshColor} from '../blockColors';

const NINE = 9 * 60;
const HOUR = 60;
const A_DAY = 1440;

export interface RuleSubject {
  /** Null for a new one. */
  rule: BlockRuleData | null;
  rules: readonly BlockRuleData[];
}

/** State and save for a line of the weekly schedule. */
export const useBlockRuleForm = (
  {rule, rules}: RuleSubject,
  opening: {weekday?: number; startMinute?: number},
  today: IsoDay,
) => {
  const {t} = useTranslation();
  const {showDialog} = useDialog();
  const userId = useAppSelector(selectUserId);
  const [title, setTitle] = useState(rule?.title ?? '');
  const [color, setColor] = useState(() => rule?.color ?? freshColor(rules.map(one => one.color)));
  const [days, setDays] = useState(
    // The route's weekday is one of the seven (0 is Sunday).
    () => rule?.days ?? (opening.weekday === undefined ? WORK_DAYS : bitOf(opening.weekday as Weekday)),
  );
  const [startMinute, setStartMinute] = useState(rule?.startMinute ?? opening.startMinute ?? NINE);
  const [endMinute, setEndMinute] = useState(rule?.endMinute ?? (startMinute + HOUR) % A_DAY);
  const category = useCategoryChoice(title, rule?.categoryId ?? null, Boolean(rule));
  const reportSaveFailure = useReportSaveFailure('schedule.saveFailed');

  const ready = title.trim() !== '' && days !== NO_DAYS;
  const saving = useRef(false);
  const {categoryId} = category;
  const save = useCallback(async () => {
    if (!ready || saving.current) {
      return;
    }
    saving.current = true;
    const fields = {title, categoryId, color, days, startMinute, endMinute};
    try {
      if (rule) {
        await updateBlockRule(rule.id, fields, today);
      } else {
        await createBlockRule(userId, fields, today);
      }
    } catch (error) {
      saving.current = false;
      await reportSaveFailure(error);
      return;
    }
    leaveSaved();
  }, [ready, title, categoryId, color, days, startMinute, endMinute, rule, today, userId, reportSaveFailure]);

  const remove = useCallback(async () => {
    if (!rule) {
      return;
    }
    const confirmed = await showDialog({
      type: 'warning',
      tone: 'danger',
      message: t('schedule.removeRuleConfirm', {title: rule.title}),
      okLabel: t('schedule.remove'),
    });
    if (!confirmed) {
      return;
    }
    try {
      await endBlockRule(rule.id, today);
    } catch (error) {
      await reportSaveFailure(error);
      return;
    }
    leaveSaved();
  }, [rule, today, showDialog, t, reportSaveFailure]);

  return {
    title,
    setTitle,
    color,
    setColor,
    days,
    setDays,
    startMinute,
    setStartMinute,
    endMinute,
    setEndMinute,
    category,
    ready,
    save,
    remove,
  };
};
