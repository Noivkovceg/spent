import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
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
  /** The timers that run, the one started last first; one at least. */
  running: readonly [TimeEntryData, ...TimeEntryData[]];
  /** To the page the timer lives on. */
  onOpen: () => void;
}

/**
 * The timer that is running, over the tab bar of every other tab: what, for how long, and Stop. With
 * several it is the last one started, and how many more there are; the page it opens has them all.
 */
export const RunningStrip: React.FC<RunningStripProps> = ({running: [entry, ...others], onOpen}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatDuration = useFormatDuration();
  const {stop} = useTimerActions();
  const now = useNow(1000);
  const title = entry.title || t('time.noName');
  const lasted = durationOf(entry, now);
  const length = formatDuration(lasted);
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
        accessibilityLabel={
          others.length > 0
            ? t('time.runningOpenOfMany', {total: others.length + 1, title, length})
            : t('time.runningOpen', {title, length})
        }
        style={({pressed}) => [styles.open, pressed && styles.pressed]}>
        <Icon name="timer" size={18} color={colors.onHeroQuiet} />
        <PrimaryText token="body" weight="medium" color={colors.onHero} numberOfLines={1} style={styles.title}>
          {title}
        </PrimaryText>
        {others.length > 0 ? (
          <View style={[styles.more, {backgroundColor: colors.heroRaise}]}>
            <PrimaryText token="meta" weight="semibold" color={colors.onHero}>
              {`+${others.length}`}
            </PrimaryText>
          </View>
        ) : null}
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
  more: {paddingHorizontal: SPACE.sm, paddingVertical: 2, borderRadius: RADIUS.full},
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
