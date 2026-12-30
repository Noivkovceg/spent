import React, {useRef} from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {HeroCard} from '../../../ui/molecules/HeroCard';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';
import {useNow} from '../../../ui/hooks/useNow';
import {clockOf, coveredPerDay, durationOf, justStopped, type TimeEntryData} from '../../../domain/time';
import {formatDisplayDate} from '../../../platform/dateFormat';
import type {IsoDay} from '../../../domain/types';
import {SPACE} from '../../../ui/globalStyles';
import {HeroButton} from '../../../ui/molecules/HeroButton';
import {RunningTimer} from './RunningTimer';

interface TimerHeroProps {
  day: IsoDay;
  /** "Time today", "Time yesterday". */
  label: string;
  /** The day's entries, the running ones included. */
  entries: readonly TimeEntryData[];
  /** The timers running now, the one started last first; shown only on today's page. */
  running: readonly TimeEntryData[];
  /** Starts one with no name yet, beside those that run. Left out on a day gone by: nothing can be started on it. */
  onStart?: () => void;
  onStop: (entry: TimeEntryData) => void;
  onChange: (entry: TimeEntryData) => void;
  /** Goes on with one that was stopped. */
  onGoOn: (entry: TimeEntryData) => void;
}

const SECOND = 1000;
const HALF_MINUTE = 30 * SECOND;
/** The buttons move as timers come and go: the second tap of a double tap is not for what came under the finger. */
const ONE_PRESS = 700;

/**
 * The Today screen's deep card: every timer that runs, each counting, with its own Stop; with none, the
 * time the day holds so far. What was stopped a moment ago can be gone on with. It reads the clock
 * itself, so a tick redraws this card and nothing else.
 */
export const TimerHero: React.FC<TimerHeroProps> = ({
  day,
  label,
  entries,
  running,
  onStart,
  onStop,
  onChange,
  onGoOn,
}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatDuration = useFormatDuration();
  const now = useNow(running.length > 0 ? SECOND : onStart ? HALF_MINUTE : null);
  const total = formatDuration(coveredPerDay(entries, [day], now)[0] ?? 0);
  const clock = (ms: number): string => formatDisplayDate(new Date(ms), 'time');

  const lastPress = useRef(0);
  const press = (act: () => void) => {
    if (Date.now() - lastPress.current >= ONE_PRESS) {
      lastPress.current = Date.now();
      act();
    }
  };
  const stop = (entry: TimeEntryData) =>
    press(() => {
      if (Date.now() - entry.startAt >= ONE_PRESS) {
        onStop(entry);
      }
    });

  const stopped = onStart ? justStopped(entries, now) : null;
  const stoppedTitle = stopped?.title || t('time.noName');
  const goOn = stopped ? (
    <View style={styles.stopped}>
      <PrimaryText token="body" color={colors.onHero} style={styles.stoppedWords}>
        {t('time.stoppedAt', {title: stoppedTitle, time: clock(stopped.endAt ?? now)})}
      </PrimaryText>
      <HeroButton
        tone="quiet"
        icon="play"
        label={t('time.goOn')}
        accessibilityLabel={t('time.goOnOf', {title: stoppedTitle})}
        onPress={() => press(() => onGoOn(stopped))}
      />
    </View>
  ) : null;
  const another = onStart ? (
    <HeroButton tone="quiet" wide icon="plus" label={t('time.another')} onPress={() => press(onStart)} />
  ) : null;
  const dayTotal = (
    <PrimaryText token="meta" weight="medium" color={colors.onHeroQuiet}>
      {t('time.dayTotal', {length: total})}
    </PrimaryText>
  );

  const [only] = running;
  if (running.length > 1) {
    return (
      <HeroCard
        key="several"
        testID="timer-hero"
        label={t('time.timersRunning', {total: running.length})}
        trailing={dayTotal}>
        {running.map((entry, index) => (
          <RunningTimer key={entry.id} entry={entry} now={now} first={index === 0} onStop={stop} onChange={onChange} />
        ))}
        {another}
        {goOn}
      </HeroCard>
    );
  }
  if (only) {
    const title = only.title || t('time.noName');
    const since = t('time.runningSince', {time: clock(only.startAt)});
    const lasted = durationOf(only, now);
    return (
      <HeroCard
        testID="timer-hero"
        label={since}
        trailing={dayTotal}
        figure={clockOf(lasted)}
        runs
        note={title}
        // Said once, in minutes: a screen reader must not hear a clock count.
        accessibilityLabel={[title, since, formatDuration(lasted)].join(', ')}>
        <View style={styles.buttons}>
          <HeroButton tone="main" icon="square" label={t('time.stop')} onPress={() => stop(only)} />
          <HeroButton tone="quiet" icon="pencil" label={t('common.change')} onPress={() => onChange(only)} />
        </View>
        <View style={styles.another}>{another}</View>
        {goOn}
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
        <>
          <View style={styles.buttons}>
            <HeroButton tone="main" icon="play" label={t('time.start')} onPress={() => press(onStart)} />
          </View>
          {goOn}
        </>
      ) : null}
    </HeroCard>
  );
};

const styles = StyleSheet.create({
  buttons: {flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.sm},
  another: {marginTop: SPACE.sm},
  stopped: {flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, marginTop: SPACE.md},
  stoppedWords: {flex: 1},
});
