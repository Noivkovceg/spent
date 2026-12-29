import React from 'react';
import {Pressable, StyleSheet} from 'react-native';
import {Icon} from './Icons';
import {Pop} from './Pop';
import {Sparks} from './Sparks';
import {useThemeColors} from '../hooks/useThemeColors';
import {RADIUS} from '../globalStyles';

interface TickProps {
  done: boolean;
  label: string;
  onPress: () => void;
  testID?: string;
}

const SIZE = 26;

/** The round tick at the start of a task, a step or a goal, a 48 target around a 26 ring. */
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
      <Pop when={done} from={0.2}>
        {done ? <Icon name="check" size={16} color={colors.onAccent} strokeWidth={3} /> : null}
      </Pop>
      <Sparks when={done} color={colors.accent} size={SIZE} />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  tick: {
    width: SIZE,
    height: SIZE,
    borderWidth: 2,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
