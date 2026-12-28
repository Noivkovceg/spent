import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {GrowBar} from '../../../ui/atoms/GrowBar';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {SectionHeader} from '../../../ui/molecules/SectionHeader';
import {SPACE, gs} from '../../../ui/globalStyles';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import type {Streak} from '../../../domain/habitStreaks';
import type {IsoDay} from '../../../domain/types';
import {formatDisplayDate} from '../../../platform/dateFormat';

interface BestStreaksProps {
  /** The longest first. */
  streaks: readonly Streak[];
  /** The one still going on, to name it. */
  current: Streak | null;
  color: string;
  today: IsoDay;
}

/** The longest runs of days a habit was kept, as bars beside each other. */
export const BestStreaks: React.FC<BestStreaksProps> = ({streaks, current, color, today}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const longest = streaks[0]?.length ?? 1;
  const date = (day: IsoDay) => formatDisplayDate(day, day.slice(0, 4) === today.slice(0, 4) ? 'dayMonth' : 'date');
  return (
    <View testID="best-streaks">
      <SectionHeader title={t('habits.streaksHeading')} />
      <View style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
        {streaks.map((streak, index) => {
          const length = t('habits.daysCount', {count: streak.length});
          const when =
            current?.first === streak.first
              ? t('habits.streakSince', {day: date(streak.first)})
              : streak.length === 1
                ? date(streak.first)
                : [date(streak.first), date(streak.last)].join(' – ');
          return (
            <View key={streak.first} accessible accessibilityLabel={[length, when].join(', ')} style={styles.streak}>
              <View style={styles.words}>
                <PrimaryText token="body" weight="semibold" variant="number">
                  {length}
                </PrimaryText>
                <PrimaryText token="meta" color={colors.secondaryText} style={gs.flexShrink}>
                  {when}
                </PrimaryText>
              </View>
              <View style={[styles.track, {backgroundColor: colors.controlFill}]}>
                <GrowBar direction="along" share={streak.length / longest} color={color} index={index} />
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {padding: SPACE.lg, gap: SPACE.md},
  streak: {gap: 6},
  words: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: SPACE.md},
  track: {height: 8, borderRadius: 6, overflow: 'hidden'},
});
