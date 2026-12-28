import React from 'react';
import {Pressable, StyleSheet} from 'react-native';
import {Icon} from '../../../ui/atoms/Icons';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {RADIUS} from '../../../ui/globalStyles';

interface TickProps {
  done: boolean;
  label: string;
  onPress: () => void;
  testID?: string;
}

/** The round tick at the start of a task or a step, a 48 target around a 26 ring. */
export const Tick: React.FC<TickProps> = ({done, label, onPress, testID}) => {
  const colors = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={11}
      accessibilityRole="checkbox"
      accessibilityState={{checked: done}}
      accessibilityLabel={label}
      testID={testID}
      style={[
        styles.tick,
        done ? {backgroundColor: colors.accent, borderColor: colors.accent} : {borderColor: colors.inputBorder},
      ]}>
      {done ? <Icon name="check" size={16} color={colors.onAccent} strokeWidth={3} /> : null}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  tick: {
    width: 26,
    height: 26,
    borderWidth: 2,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
