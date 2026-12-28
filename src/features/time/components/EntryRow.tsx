import React from 'react';
import {useTranslation} from 'react-i18next';
import {Row} from '../../../ui/molecules/Row';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {useFormatAmount} from '../../../ui/hooks/useFormatAmount';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';
import {durationOf, type TimeEntryData} from '../../../domain/time';
import {formatDisplayDate} from '../../../platform/dateFormat';
import type {CategoryRef} from '../../../domain/types';

interface EntryRowProps {
  entry: TimeEntryData;
  category: CategoryRef | undefined;
  /** What was spent during it; 0 for nothing. */
  spent: number;
  now: number;
  onPress: (entry: TimeEntryData) => void;
}

/** One stretch of time in a day's list: what it was, from when to when, how long, and what it cost. */
export const EntryRow: React.FC<EntryRowProps> = React.memo(({entry, category, spent, now, onPress}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatAmount = useFormatAmount();
  const formatDuration = useFormatDuration();
  const clock = (ms: number): string => formatDisplayDate(new Date(ms), 'time');
  const times = t('time.fromTo', {
    from: clock(entry.startAt),
    to: entry.endAt === null ? t('time.now') : clock(entry.endAt),
  });
  return (
    <Row
      icon={category ? undefined : 'timer'}
      dynamicIcon={category?.icon || undefined}
      tint={category?.color}
      title={entry.title || t('time.noName')}
      titleColor={entry.title ? undefined : colors.attention}
      subtitle={category ? `${times} · ${category.name}` : times}
      amount={formatDuration(durationOf(entry, now))}
      amountNote={spent > 0 ? t('time.spentDuring', {amount: formatAmount(spent)}) : undefined}
      onPress={() => onPress(entry)}
      chevron={false}
      testID={`entry-${entry.id}`}
    />
  );
});
