import React from 'react';
import {useTranslation} from 'react-i18next';
import type {IsoDay} from '../../../domain/types';
import {navigate} from '../../../platform/navigationUtils';
import {useEntryName} from '../../../ui/hooks/useEntryName';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {ListSection} from '../../../ui/molecules/ListSection';
import {Row} from '../../../ui/molecules/Row';
import {clockOf} from '../diaryText';
import {useDiaryOn} from '../hooks/useDiary';

/** On Today: what was written that day, a place to write more, and the way to the rest. */
export const DiaryToday: React.FC<{day: IsoDay}> = ({day}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const nameOf = useEntryName();
  const entries = useDiaryOn(day) ?? [];
  return (
    <ListSection title={t('diary.title')}>
      {entries.map(entry => (
        <Row
          key={entry.id}
          icon={entry.isList ? 'list-checks' : 'notebook-pen'}
          title={nameOf(entry)}
          value={entry.minute === null ? undefined : clockOf(day, entry.minute)}
          onPress={() => navigate('DiaryEntryScreen', {entryId: entry.id})}
          testID={`diary-${entry.id}`}
        />
      ))}
      <Row
        icon="plus"
        tint={colors.accent}
        title={t('diary.write')}
        onPress={() => navigate('DiaryEntryScreen', {day})}
        chevron={false}
        testID="write-diary"
      />
      <Row icon="book-open" title={t('diary.openAll')} onPress={() => navigate('DiaryScreen')} testID="open-diary" />
    </ListSection>
  );
};
