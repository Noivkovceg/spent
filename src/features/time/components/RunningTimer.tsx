import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import Animated from 'react-native-reanimated';
import {useTranslation} from 'react-i18next';
import {Amount} from '../../../ui/atoms/Amount';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';
import {useLargeText} from '../../../ui/hooks/useLargeText';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {HeroButton} from '../../../ui/molecules/HeroButton';
import {SPACE} from '../../../ui/globalStyles';
import {MAKE_ROOM, RISE} from '../../../ui/motion';
import {clockOf, durationOf, type TimeEntryData} from '../../../domain/time';
import {formatDisplayDate} from '../../../platform/dateFormat';

/** One that began this short a while ago is seen to come in. */
const JUST_BEGUN_MS = 3000;

interface RunningTimerProps {
  entry: TimeEntryData;
  now: number;
  /** The first of the list needs no line above it. */
  first: boolean;
  onStop: (entry: TimeEntryData) => void;
  onChange: (entry: TimeEntryData) => void;
}

/** One of several timers that run at once, on the deep card: its own clock as large as a single one's, and its own Stop. */
export const RunningTimer: React.FC<RunningTimerProps> = ({entry, now, first, onStop, onChange}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const largeText = useLargeText();
  const formatDuration = useFormatDuration();
  const title = entry.title || t('time.noName');
  const since = t('time.runningSince', {time: formatDisplayDate(new Date(entry.startAt), 'time')});
  const lasted = durationOf(entry, now);
  const change = () => onChange(entry);
  return (
    <Animated.View
      entering={first && lasted < JUST_BEGUN_MS ? RISE : undefined}
      layout={MAKE_ROOM}
      testID={`running-${entry.id}`}
      style={[
        styles.timer,
        largeText ? styles.stacked : styles.beside,
        first ? undefined : [styles.line, {borderTopColor: colors.heroRaise}],
      ]}>
      <Pressable
        onPress={change}
        accessibilityRole="button"
        // Said once, in minutes: a screen reader must not hear a clock count.
        accessibilityLabel={[title, since, formatDuration(lasted)].join(', ')}
        style={({pressed}) => [largeText ? undefined : styles.words, pressed && styles.pressed]}>
        <PrimaryText token="body" weight="semibold" color={colors.onHero} numberOfLines={2}>
          {title}
        </PrimaryText>
        <Amount token="hero" color={colors.onHero}>
          {clockOf(lasted)}
        </Amount>
        <PrimaryText token="meta" color={colors.onHeroQuiet}>
          {since}
        </PrimaryText>
      </Pressable>
      <View style={largeText ? styles.buttonsUnder : styles.buttonsBeside}>
        <HeroButton
          tone="main"
          icon="square"
          label={t('time.stop')}
          accessibilityLabel={t('time.stopOf', {title})}
          onPress={() => onStop(entry)}
        />
        <HeroButton
          tone="quiet"
          icon="pencil"
          label={t('common.change')}
          accessibilityLabel={t('time.changeOf', {title})}
          onPress={change}
        />
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  timer: {paddingVertical: 14, gap: SPACE.md},
  beside: {flexDirection: 'row', alignItems: 'center'},
  stacked: {flexDirection: 'column'},
  line: {borderTopWidth: 1},
  words: {flex: 1},
  buttonsBeside: {gap: SPACE.sm},
  buttonsUnder: {flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.sm},
  pressed: {opacity: 0.7},
});
