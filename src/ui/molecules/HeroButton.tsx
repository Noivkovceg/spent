import React from 'react';
import {Pressable, StyleSheet} from 'react-native';
import {Icon} from '../atoms/Icons';
import type {IconName} from '../atoms/IconRegistry';
import {PrimaryText} from '../atoms/PrimaryText';
import {useThemeColors} from '../hooks/useThemeColors';
import {MIN_TOUCH, RADIUS, SPACE} from '../globalStyles';

interface HeroButtonProps {
  label: string;
  icon: IconName;
  onPress: () => void;
  /** `main` is the one thing to do on the deep card: white, its words in the card's own colour. */
  tone: 'main' | 'quiet';
}

/** A button on the deep card. */
export const HeroButton: React.FC<HeroButtonProps> = ({label, icon, onPress, tone}) => {
  const colors = useThemeColors();
  const main = tone === 'main';
  const ink = main ? colors.hero : colors.onHero;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({pressed}) => [
        styles.button,
        main && styles.main,
        {backgroundColor: main ? colors.onHero : colors.heroRaise},
        pressed && styles.pressed,
      ]}>
      <Icon name={icon} size={18} color={ink} strokeWidth={2.25} />
      <PrimaryText token="body" weight="semibold" color={ink} style={styles.label}>
        {label}
      </PrimaryText>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: {
    minHeight: MIN_TOUCH,
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACE.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.sm,
  },
  main: {flexGrow: 1},
  label: {flexShrink: 1, textAlign: 'center'},
  pressed: {opacity: 0.8},
});
