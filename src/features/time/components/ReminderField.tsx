import React from 'react';
import {useTranslation} from 'react-i18next';
import {lengthWords} from '../../../i18n/planWords';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {ChoiceChips} from '../../../ui/molecules/ChoiceChips';

interface ReminderFieldProps {
  /** Minutes before the task's time (before 9:00 of its day when it has none), or null for none. */
  value: number | null;
  onChange: (value: number | null) => void;
  /** Whether the task has a time of day. */
  timed: boolean;
}

const A_DAY = 1440;
/** Before a time, and before a day with no time. */
const TIMED = [0, 10, 30, 60, A_DAY];
const UNTIMED = [0, A_DAY];
const NONE = -1;

/** When to be reminded, as one tap. */
export const ReminderField: React.FC<ReminderFieldProps> = ({value, onChange, timed}) => {
  const {t} = useTranslation();
  const offered = timed ? TIMED : UNTIMED;
  // One set elsewhere, or before the time was taken off, is offered as it is rather than lost.
  const minutes = value === null || offered.includes(value) ? offered : [...offered, value].sort((a, b) => a - b);
  const morning = formatDisplayDate(new Date(2026, 0, 5, 9), 'time');
  const labelOf = (before: number): string => {
    if (before === 0) {
      return timed ? t('tasks.remindAtTime') : t('tasks.remindThatDay', {time: morning});
    }
    if (before === A_DAY) {
      return timed ? t('tasks.remindDayBefore') : t('tasks.remindEveBefore', {time: morning});
    }
    return t('tasks.remindBefore', {length: lengthWords(before, t)});
  };
  return (
    <ChoiceChips<number>
      choices={[
        {key: NONE, label: t('tasks.remindNever')},
        ...minutes.map(before => ({key: before, label: labelOf(before)})),
      ]}
      value={value ?? NONE}
      onChange={key => onChange(key === NONE ? null : key)}
    />
  );
};
