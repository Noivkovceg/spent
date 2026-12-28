import React from 'react';
import {StyleSheet, View, type AccessibilityActionEvent} from 'react-native';
import {Amount} from '../../../ui/atoms/Amount';
import {IconButton} from '../../../ui/atoms/IconButton';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {RADIUS, SPACE} from '../../../ui/globalStyles';

interface TargetStepperProps {
  /** The target in words: "8 times", "30 h", "80%". */
  figure: string;
  onStep: (by: -1 | 1) => void;
  fewerLabel: string;
  moreLabel: string;
}

const ACTIONS = [
  {name: 'increment' as const, label: 'increment'},
  {name: 'decrement' as const, label: 'decrement'},
];

/** The goal's figure, large, between less and more. One adjustable control to a screen reader. */
export const TargetStepper: React.FC<TargetStepperProps> = ({figure, onStep, fewerLabel, moreLabel}) => {
  const colors = useThemeColors();
  const onAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'increment') {
      onStep(1);
    } else if (event.nativeEvent.actionName === 'decrement') {
      onStep(-1);
    }
  };
  const button = (by: -1 | 1) => (
    <View style={[styles.button, {backgroundColor: colors.controlFill}]}>
      <IconButton
        icon={by < 0 ? 'minus' : 'plus'}
        accessibilityLabel={by < 0 ? fewerLabel : moreLabel}
        onPress={() => onStep(by)}
      />
    </View>
  );
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityValue={{text: figure}}
      accessibilityActions={ACTIONS}
      onAccessibilityAction={onAction}
      testID="goal-target"
      style={[styles.card, {backgroundColor: colors.containerColor}]}>
      {button(-1)}
      <View style={styles.figure}>
        <Amount token="screenTitle">{figure}</Amount>
      </View>
      {button(1)}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.sm,
    borderRadius: RADIUS.card,
    padding: SPACE.lg,
  },
  button: {borderRadius: RADIUS.full},
  figure: {flex: 1, alignItems: 'center'},
});
