import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {AppIcon} from '../../../ui/atoms/AppIcon';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useAppIcons} from '../../../ui/hooks/useAppIcons';
import {useFormatAmount} from '../../../ui/hooks/useFormatAmount';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import type {AppMark} from '../../../domain/appUse';
import {heightOf, topOf, type TimeScale} from '../../../domain/dayLayout';
import {HOUR_MS} from '../../../domain/time';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {SIDE_LINE, type SideLayout} from '../hooks/useDayLayout';

interface SideLaneProps {
  side: SideLayout;
  scale: TimeScale;
  /** How much the words are enlarged. */
  words: number;
  width: number;
  onOpenMoney: (key: string) => void;
  onOpenApps: (mark: AppMark) => void;
}

const USE = 3;
const ICON = 16;
const SLOP = {top: 12, bottom: 12};

const clock = (moment: number): string => formatDisplayDate(new Date(moment), 'time');

/**
 * The column at the end of the time line, a line each: what was paid, and the apps in use with how long.
 * The thin line down its side is when the phone was in use.
 */
export const SideLane: React.FC<SideLaneProps> = React.memo(({side, scale, words, width, onOpenMoney, onOpenApps}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatAmount = useFormatAmount();
  const formatDuration = useFormatDuration();
  // Under an hour there is room for two icons beside the length.
  const shownOf = (ms: number): number => (ms < HOUR_MS ? 2 : 1);
  const icons = useAppIcons([
    ...new Set(
      side.lines.flatMap(line =>
        line.kind === 'apps' ? line.mark.apps.slice(0, shownOf(line.mark.ms)).map(({app}) => app) : [],
      ),
    ),
  ]);
  const line = SIDE_LINE * words;
  return (
    <View pointerEvents="box-none" style={[styles.lane, {width, height: heightOf(scale)}]} testID="side-lane">
      {side.sessions.map(({start, end}) => {
        const top = topOf(start, scale);
        return (
          <View
            key={start}
            pointerEvents="none"
            style={[
              styles.use,
              {top, height: Math.max(2, topOf(end, scale) - top), backgroundColor: colors.secondaryText},
            ]}
          />
        );
      })}
      {side.lines.map(({top, ...what}) => {
        if (what.kind === 'money') {
          const {mark} = what;
          const [first] = mark.rows;
          const amount = formatAmount(mark.amount);
          return (
            <Pressable
              key={`money ${mark.key}`}
              onPress={() => onOpenMoney(mark.key)}
              hitSlop={SLOP}
              accessibilityRole="button"
              accessibilityLabel={
                mark.rows.length === 1 && first
                  ? t('schedule.moneySpoken', {title: first.title, amount, time: clock(first.at)})
                  : t('schedule.moneySpokenMany', {count: mark.rows.length, amount, time: clock(first?.at ?? 0)})
              }
              testID={`money-${mark.key}`}
              style={({pressed}) => [styles.line, {top, height: line}, pressed && styles.pressed]}>
              <PrimaryText
                token="micro"
                weight="semibold"
                variant="number"
                color={colors.primaryText}
                numberOfLines={1}
                adjustsFontSizeToFit
                maxFontSizeMultiplier={words}
                style={styles.words}>
                {amount}
              </PrimaryText>
            </Pressable>
          );
        }
        const {mark} = what;
        const length = formatDuration(mark.ms);
        const shown = mark.apps.slice(0, shownOf(mark.ms));
        return (
          <Pressable
            key={`apps ${mark.key}`}
            onPress={() => onOpenApps(mark)}
            hitSlop={SLOP}
            accessibilityRole="button"
            accessibilityLabel={t('screenTime.thenSpoken', {
              time: clock(mark.start),
              length,
              apps: mark.apps.map(({name}) => name).join(', ') || t('screenTime.title'),
            })}
            testID={`apps-${mark.key}`}
            style={({pressed}) => [styles.line, {top, height: line}, pressed && styles.pressed]}>
            {shown.length > 0 ? (
              shown.map(({app}) => <AppIcon key={app} icon={icons.get(app)} size={ICON} />)
            ) : (
              <AppIcon icon={null} size={ICON - 2} />
            )}
            <PrimaryText
              token="micro"
              variant="number"
              color={colors.secondaryText}
              numberOfLines={1}
              maxFontSizeMultiplier={words}
              style={styles.words}>
              {length}
            </PrimaryText>
          </Pressable>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  lane: {position: 'absolute', right: 0, top: 0},
  use: {position: 'absolute', left: 0, width: USE, borderRadius: 2, opacity: 0.6},
  line: {position: 'absolute', left: USE + 5, right: 0, flexDirection: 'row', alignItems: 'center', gap: 3},
  words: {flexShrink: 1, marginLeft: 1},
  pressed: {opacity: 0.6},
});
