import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import type {WeekFigure} from '../../../domain/weekLookBack';
import {navigate} from '../../../platform/navigationUtils';
import {Amount} from '../../../ui/atoms/Amount';
import {IconButton} from '../../../ui/atoms/IconButton';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useFormatSpend} from '../../../ui/hooks/useFormatSpend';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {MIN_TOUCH, RADIUS, SPACE} from '../../../ui/globalStyles';
import {findingText} from '../findingText';
import {useSay} from '../hooks/useSay';
import {useWeekLookBack} from '../hooks/useWeekLookBack';

interface Line {
  label: string;
  figure: string;
  /** Next to the week before; null when that one had nothing. */
  change: string | null;
}

/**
 * On Today, at the start of a week: what the last one came to, each figure next to the week before it,
 * and what changed most. A tap opens that week on Stats; the X puts the card away until the next one.
 */
export const WeekCard: React.FC = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const say = useSay();
  const formatSpend = useFormatSpend();
  const {found, start, hide} = useWeekLookBack();
  if (!found) {
    return null;
  }
  const {ms, spent, kept, finding} = found;
  const compared = (change: number, write: (value: number) => string): string => {
    const figure = {figure: write(Math.abs(change))};
    return change === 0
      ? t('review.weekSame')
      : change > 0
        ? t('review.weekMore', figure)
        : t('review.weekLess', figure);
  };
  const comparedTimes = (change: number): string =>
    change === 0
      ? t('review.weekSame')
      : change > 0
        ? t('review.weekTimesMore', {count: change})
        : t('review.weekTimesFewer', {count: -change});
  const line = (
    label: string,
    of: WeekFigure | null,
    write: (value: number) => string,
    compare: (change: number) => string,
  ): Line[] =>
    of === null ? [] : [{label, figure: write(of.value), change: of.change === null ? null : compare(of.change)}];
  const lines = [
    ...line(t('review.timeRecorded'), ms, say.length, change => compared(change, say.length)),
    ...line(
      t('review.spent'),
      spent,
      value => formatSpend(value).text,
      change => compared(change, say.amount),
    ),
    ...line(t('review.habitsKept'), kept, count => t('review.times', {count}), comparedTimes),
  ];
  const most = finding === null ? null : findingText(finding, say).title;
  const spoken = [
    t('timeReport.lastWeek'),
    ...lines.flatMap(({label, figure, change}) => [label, figure, change]),
    most,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <View testID="week-look-back" style={[styles.card, {backgroundColor: colors.containerColor}]}>
      <Pressable
        onPress={() => navigate('TabStack', {screen: 'ReportsScreen', params: {week: start}})}
        accessibilityRole="button"
        accessibilityLabel={spoken}
        accessibilityHint={t('review.weekHint')}
        testID="open-last-week"
        style={({pressed}) => [styles.open, pressed && styles.pressed]}>
        <PrimaryText token="body" weight="semibold" style={styles.title}>
          {t('timeReport.lastWeek')}
        </PrimaryText>
        {lines.map(({label, figure, change}) => (
          <View key={label}>
            <View style={styles.line}>
              <PrimaryText token="body" style={styles.label}>
                {label}
              </PrimaryText>
              <Amount token="body">{figure}</Amount>
            </View>
            {change === null ? null : (
              <PrimaryText token="meta" color={colors.secondaryText}>
                {change}
              </PrimaryText>
            )}
          </View>
        ))}
        {most === null ? null : (
          <PrimaryText token="body" style={styles.most}>
            {most}
          </PrimaryText>
        )}
      </Pressable>
      <View style={styles.hide}>
        <IconButton
          icon="x"
          color={colors.secondaryText}
          accessibilityLabel={t('review.weekHide')}
          onPress={hide}
          testID="hide-last-week"
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {borderRadius: RADIUS.card, marginTop: SPACE.lg},
  open: {padding: SPACE.lg, gap: SPACE.sm},
  // The X stands beside it.
  title: {paddingEnd: MIN_TOUCH - SPACE.lg},
  // The figure goes under its label when large text leaves no room beside it.
  line: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: SPACE.md},
  // All the room beside the figure: in a box as wide as its word, PrimaryText takes the word for too long.
  label: {flexGrow: 1, flexShrink: 1},
  // About the week, not about the habits it stands under.
  most: {marginTop: SPACE.xs},
  // In the card's corner, its glyph on the title's line.
  hide: {position: 'absolute', top: SPACE.xs, end: 0},
  pressed: {opacity: 0.6},
});
