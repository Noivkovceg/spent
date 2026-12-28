import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {momentOfMinute} from '../../../domain/blocks';
import type {QuietSuggestion} from '../../../domain/quietTimes';
import {MINUTE_MS} from '../../../domain/time';
import type {WeekdayBits} from '../../../domain/weekdays';
import {EVERY_DAY} from '../../../domain/weekdays';
import {weekdayWords} from '../../../i18n/planWords';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {logRejection} from '../../../platform/errorLog';
import {Pill} from '../../../ui/atoms/Pill';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {ListSection} from '../../../ui/molecules/ListSection';
import {RowTile} from '../../../ui/molecules/Row';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';
import {useToday} from '../../../ui/hooks/useFreshWhileFocused';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {SPACE, gs} from '../../../ui/globalStyles';
import {useQuietTimes} from '../hooks/useQuietTimes';

/** One at a time, above the user's own habits: the next follows an answer. */
const SHOWN = 1;

/** On Habits: a time that is usually free, with a habit that fits it. */
export const QuietTimes: React.FC = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatDuration = useFormatDuration();
  const today = useToday();
  const timeText = (minute: number) => formatDisplayDate(new Date(momentOfMinute(today, minute)), 'time');
  const {suggestions, accept, dismiss} = useQuietTimes(timeText);
  const daysText = (days: WeekdayBits) =>
    days === EVERY_DAY ? t('tasks.everyDays', {count: 1}) : weekdayWords(days, t);
  const nameOf = ({title, minutes}: QuietSuggestion) =>
    minutes > 0 ? t('review.quietHabit', {habit: title, length: formatDuration(minutes * MINUTE_MS)}) : title;
  return (
    <ListSection title={t('review.quiet')}>
      {suggestions.slice(0, SHOWN).map(one => (
        <View key={one.habitId} style={styles.row} testID={`quiet-${one.habitId}`}>
          <RowTile icon="leaf" tint={colors.accent} />
          <View style={gs.flex1}>
            <PrimaryText token="body" weight="medium">
              {nameOf(one)}
            </PrimaryText>
            <PrimaryText token="meta" color={colors.secondaryText} style={styles.when}>
              {t('review.quietWhen', {
                days: daysText(one.days),
                from: timeText(one.start),
                to: timeText(one.end),
              })}
            </PrimaryText>
            <View style={styles.answers}>
              <Pill
                tone="quiet"
                icon="bell"
                label={t('review.quietAccept', {time: timeText(one.start)})}
                onPress={() => logRejection(accept(one))}
              />
              <Pill tone="quiet" label={t('review.quietDismiss')} onPress={() => dismiss(one)} />
            </View>
          </View>
        </View>
      ))}
    </ListSection>
  );
};

const styles = StyleSheet.create({
  row: {flexDirection: 'row', gap: SPACE.md, paddingHorizontal: SPACE.lg, paddingVertical: SPACE.md},
  when: {marginTop: 2},
  // 12 between two lines of pills keeps their 48 targets apart.
  answers: {flexDirection: 'row', flexWrap: 'wrap', columnGap: SPACE.sm, rowGap: SPACE.md, marginTop: SPACE.md},
});
