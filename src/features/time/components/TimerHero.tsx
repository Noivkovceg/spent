import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {HeroCard} from '../../../ui/molecules/HeroCard';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';
import {useNow} from '../../../ui/hooks/useNow';
import {clockOf, coveredPerDay, durationOf, type TimeEntryData} from '../../../domain/time';
import {formatDisplayDate} from '../../../platform/dateFormat';
import type {IsoDay} from '../../../domain/types';
import {SPACE} from '../../../ui/globalStyles';
import {HeroButton} from '../../../ui/molecules/HeroButton';

interface TimerHeroProps {
  day: IsoDay;
  /** "Time today", "Time yesterday". */
  label: string;
  /** The day's entries, the running one included. */
  entries: readonly TimeEntryData[];
  /** The timers running now, the one started last first; shown only on today's page. */
  running: readonly TimeEntryData[];
  /** Left out on a day gone by: nothing can be started on it. */
  onStart?: () => void;
  /** Starts another on top of the one running, which goes on. */
  onMeanwhile: () => void;
  onStop: (entry: TimeEntryData) => void;
  onChange: (entry: TimeEntryData) => void;
}

const SECOND = 1000;
const HALF_MINUTE = 30 * SECOND;
/** Stop takes Start's place under the finger: the second tap of a double tap is not a stop. */
const JUST_STARTED = 700;

/**
 * The Today screen's deep card. With a timer running it is that timer, counting; otherwise the time
 * the day holds so far. It reads the clock itself, so a tick redraws this card and nothing else.
 */
export const TimerHero: React.FC<TimerHeroProps> = ({
  day,
  label,
  entries,
  running: [running, below],
  onStart,
  onMeanwhile,
  onStop,
  onChange,
}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatDuration = useFormatDuration();
  const now = useNow(running ? SECOND : onStart ? HALF_MINUTE : null);
  const total = formatDuration(coveredPerDay(entries, [day], now)[0] ?? 0);

  if (running) {
    const title = running.title || t('time.noName');
    const since = t('time.runningSince', {time: formatDisplayDate(new Date(running.startAt), 'time')});
    return (
      <HeroCard
        testID="timer-hero"
        label={since}
        trailing={
          <PrimaryText token="meta" weight="medium" color={colors.onHeroQuiet}>
            {t('time.dayTotal', {length: total})}
          </PrimaryText>
        }
        figure={clockOf(durationOf(running, now))}
        runs
        note={title}
        // Said once, in minutes: a screen reader must not hear a clock count.
        accessibilityLabel={[title, since, formatDuration(durationOf(running, now))].join(', ')}>
        <View style={styles.buttons}>
          <HeroButton
            tone="main"
            icon="square"
            label={t('time.stop')}
            onPress={() => Date.now() - running.startAt > JUST_STARTED && onStop(running)}
          />
          <HeroButton tone="quiet" icon="pencil" label={t('common.change')} onPress={() => onChange(running)} />
          {below ? null : <HeroButton tone="quiet" icon="layers" label={t('time.meanwhile')} onPress={onMeanwhile} />}
        </View>
        {below ? (
          <View style={styles.below}>
            <PrimaryText token="body" color={colors.onHero} style={styles.belowWords}>
              {t('time.alsoGoing', {
                title: below.title || t('time.noName'),
                time: formatDisplayDate(new Date(below.startAt), 'time'),
              })}
            </PrimaryText>
            <HeroButton tone="quiet" icon="square" label={t('time.stop')} onPress={() => onStop(below)} />
          </View>
        ) : null}
      </HeroCard>
    );
  }
  return (
    <HeroCard
      testID="timer-hero"
      label={label}
      figure={total}
      note={entries.length === 0 ? (onStart ? t('time.nothingYet') : t('time.nothingThatDay')) : undefined}>
      {onStart ? (
        <View style={styles.buttons}>
          <HeroButton tone="main" icon="play" label={t('time.start')} onPress={onStart} />
        </View>
      ) : null}
    </HeroCard>
  );
};

const styles = StyleSheet.create({
  buttons: {flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.sm},
  below: {flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, marginTop: SPACE.md},
  belowWords: {flex: 1},
});
