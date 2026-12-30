import React from 'react';
import {Pressable, StyleSheet} from 'react-native';
import Animated from 'react-native-reanimated';
import {Icon} from '../atoms/Icons';
import type {IconName} from '../atoms/IconRegistry';
import {PrimaryText} from '../atoms/PrimaryText';
import {usePressIn} from '../hooks/usePressIn';
import {useThemeColors} from '../hooks/useThemeColors';
import {MIN_TOUCH, RADIUS, SPACE} from '../globalStyles';

interface HeroButtonProps {
  label: string;
  icon: IconName;
  onPress: () => void;
  /** `main` is the one thing to do on the deep card: white, its words in the card's own colour. */
  tone: 'main' | 'quiet';
  /** As wide as its line, as the main one is. */
  wide?: boolean;
  /** Said for it, where the words alone do not tell which of several it is for ("Stop Reading"). */
  accessibilityLabel?: string;
}

/** A button on the deep card. */
export const HeroButton: React.FC<HeroButtonProps> = ({
  label,
  icon,
  onPress,
  tone,
  wide = false,
  accessibilityLabel = label,
}) => {
  const colors = useThemeColors();
  const main = tone === 'main';
  const ink = main ? colors.hero : colors.onHero;
  const {pressed: gives, onPressIn, onPressOut} = usePressIn();
  return (
    <Animated.View style={[(main || wide) && styles.main, gives]}>
      <Pressable
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({pressed}) => [
          styles.button,
          {backgroundColor: main ? colors.onHero : colors.heroRaise},
          pressed && styles.pressed,
        ]}>
        <Icon name={icon} size={18} color={ink} strokeWidth={2.25} />
        <PrimaryText token="body" weight="semibold" color={ink} style={styles.label}>
          {label}
        </PrimaryText>
      </Pressable>
    </Animated.View>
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
