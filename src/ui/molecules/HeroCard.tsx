import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {PrimaryText} from '../atoms/PrimaryText';
import {Amount} from '../atoms/Amount';
import {useThemeColors} from '../hooks/useThemeColors';
import {RADIUS, SPACE} from '../globalStyles';

interface HeroCardProps {
  /** What the figure is ("Spent this month"). */
  label: string;
  figure: string;
  /** A quiet sentence under the figure. */
  note?: string;
  /** Beside the label, at the end ("Today", a small button). */
  trailing?: React.ReactNode;
  /** Under a hairline: buttons, a chart, two more figures. */
  children?: React.ReactNode;
  onPress?: () => void;
  /** Said for the figure block; the label, figure and note by default. */
  accessibilityLabel?: string;
  testID?: string;
}

/**
 * The one deep card of a screen (the design): the figure the screen is about, on the accent's dark
 * tone, white words. A screen has one at most; everything else is a white card.
 */
export const HeroCard: React.FC<HeroCardProps> = ({
  label,
  figure,
  note,
  trailing,
  children,
  onPress,
  accessibilityLabel,
  testID,
}) => {
  const colors = useThemeColors();
  const spoken = accessibilityLabel ?? [label, figure, note].filter(Boolean).join(', ');
  const block = (
    <>
      <Amount token="hero" color={colors.onHero}>
        {figure}
      </Amount>
      {note ? (
        <PrimaryText token="meta" color={colors.onHeroQuiet} style={styles.note}>
          {note}
        </PrimaryText>
      ) : null}
    </>
  );
  return (
    <View testID={testID} style={[styles.card, {backgroundColor: colors.hero}]}>
      <View style={styles.head}>
        <PrimaryText token="meta" weight="medium" color={colors.onHeroQuiet} style={styles.label}>
          {label}
        </PrimaryText>
        {trailing ?? null}
      </View>
      {onPress ? (
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={spoken}
          style={({pressed}) => (pressed ? styles.pressed : undefined)}>
          {block}
        </Pressable>
      ) : (
        <View accessible accessibilityLabel={spoken}>
          {block}
        </View>
      )}
      {children ? <View style={[styles.foot, {borderTopColor: colors.heroRaise}]}>{children}</View> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {borderRadius: RADIUS.hero, paddingHorizontal: 22, paddingTop: 18, paddingBottom: 18, marginBottom: SPACE.md},
  head: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACE.sm, minHeight: 28},
  label: {flexShrink: 1},
  note: {marginTop: SPACE.xs},
  foot: {marginTop: SPACE.lg, paddingTop: 14, borderTopWidth: 1},
  pressed: {opacity: 0.7},
});
