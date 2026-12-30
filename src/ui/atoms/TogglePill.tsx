import React from 'react';
import {Pressable, StyleSheet, type Insets} from 'react-native';
import {Icon} from './Icons';
import type {IconName} from './IconRegistry';
import {PrimaryText} from './PrimaryText';
import {useThemeColors} from '../hooks/useThemeColors';
import {RADIUS, SPACE} from '../globalStyles';

/** Drawn 36 high; the slop takes the target to 48, up and down only, as on Pill. */
const MIN_HEIGHT = 36;
const SLOP: Insets = {top: 6, bottom: 6};

interface TogglePillProps {
  label: string;
  /** What it shows or hides, in full: the label is one word. */
  spoken: string;
  icon: IconName;
  on: boolean;
  onPress: () => void;
  testID: string;
}

/** Shows or hides one layer of a page (the apps in use, the plan) with one press: filled while it is shown. */
export const TogglePill: React.FC<TogglePillProps> = ({label, spoken, icon, on, onPress, testID}) => {
  const colors = useThemeColors();
  const ink = on ? colors.onAccentSoft : colors.secondaryText;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={SLOP}
      accessibilityRole="switch"
      accessibilityState={{checked: on}}
      accessibilityLabel={spoken}
      testID={testID}
      style={({pressed}) => [
        styles.pill,
        {
          backgroundColor: on ? colors.accentSoft : undefined,
          borderColor: on ? colors.accentSoft : colors.inputBorder,
        },
        pressed && styles.pressed,
      ]}>
      <Icon name={icon} size={14} color={ink} />
      <PrimaryText token="meta" weight="semibold" color={ink}>
        {label}
      </PrimaryText>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: MIN_HEIGHT,
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  pressed: {opacity: 0.7},
});
