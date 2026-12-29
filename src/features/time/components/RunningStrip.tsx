import React from 'react';
import {Pressable, StyleSheet} from 'react-native';
import Animated from 'react-native-reanimated';
import {useTranslation} from 'react-i18next';
import {Icon} from '../../../ui/atoms/Icons';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';
import {useNow} from '../../../ui/hooks/useNow';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {MIN_TOUCH, RADIUS, SPACE} from '../../../ui/globalStyles';
import {RISE, SINK} from '../../../ui/motion';
import {clockOf, durationOf, type TimeEntryData} from '../../../domain/time';
import {logRejection} from '../../../platform/errorLog';
import {useTimerActions} from '../hooks/useTimerActions';

interface RunningStripProps {
  entry: TimeEntryData;
  /** To the page the timer lives on. */
  onOpen: () => void;
}

/** The timer that is running, over the tab bar of every other tab: what, for how long, and Stop. */
export const RunningStrip: React.FC<RunningStripProps> = ({entry, onOpen}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatDuration = useFormatDuration();
  const {stop} = useTimerActions();
  const now = useNow(1000);
  const title = entry.title || t('time.noName');
  const lasted = durationOf(entry, now);
  return (
    <Animated.View
      entering={RISE}
      exiting={SINK}
      testID="running-strip"
      style={[styles.strip, {backgroundColor: colors.hero}]}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        // In minutes: a screen reader must not hear a clock count.
        accessibilityLabel={t('time.runningOpen', {title, length: formatDuration(lasted)})}
        style={({pressed}) => [styles.open, pressed && styles.pressed]}>
        <Icon name="timer" size={18} color={colors.onHeroQuiet} />
        <PrimaryText token="body" weight="medium" color={colors.onHero} numberOfLines={1} style={styles.title}>
          {title}
        </PrimaryText>
        <PrimaryText token="body" weight="semibold" variant="number" color={colors.onHero}>
          {clockOf(lasted)}
        </PrimaryText>
      </Pressable>
      <Pressable
        onPress={() => logRejection(stop(entry.id))}
        accessibilityRole="button"
        accessibilityLabel={t('time.stopOf', {title})}
        style={({pressed}) => [styles.stop, {backgroundColor: colors.onHero}, pressed && styles.pressed]}>
        <Icon name="square" size={14} color={colors.hero} strokeWidth={2.5} />
        <PrimaryText token="meta" weight="semibold" color={colors.hero}>
          {t('time.stop')}
        </PrimaryText>
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: MIN_TOUCH + 4,
    borderRadius: RADIUS.full,
    paddingEnd: 6,
    elevation: 6,
  },
  open: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    minHeight: MIN_TOUCH,
    paddingStart: SPACE.lg,
    paddingEnd: SPACE.md,
  },
  title: {flex: 1},
  stop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.full,
  },
  pressed: {opacity: 0.75},
});
