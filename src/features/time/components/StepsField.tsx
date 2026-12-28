import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {CustomInput} from '../../../ui/atoms/CustomInput';
import {IconButton} from '../../../ui/atoms/IconButton';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {MIN_TOUCH, SPACE, gs} from '../../../ui/globalStyles';
import {Tick} from '../../../ui/atoms/Tick';

interface Step {
  id: string;
  title: string;
  done: boolean;
}

interface StepsFieldProps {
  steps: readonly Step[];
  /** The next step's words, kept by the form so that Save takes them along. */
  pending: string;
  onPending: (title: string) => void;
  onAdd: () => void;
  onToggle: (step: Step) => void;
  onRename: (step: Step, title: string) => void;
  onRemove: (step: Step) => void;
  /** The longest a step's name may be. */
  maxLength: number;
  /** Opened just now: the first step can be typed at once. */
  autoFocus: boolean;
}

/** The steps of a task: tick one, change its words by tapping them, and add the next without the keyboard closing. */
export const StepsField: React.FC<StepsFieldProps> = ({
  steps,
  pending,
  onPending,
  onAdd,
  onToggle,
  onRename,
  onRemove,
  maxLength,
  autoFocus,
}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const [changing, setChanging] = useState<{id: string; title: string} | null>(null);
  const finish = (step: Step) => {
    if (changing) {
      onRename(step, changing.title);
    }
    setChanging(null);
  };
  return (
    <View>
      {steps.map(step => (
        <View key={step.id} style={[gs.rowCenter, styles.step]} testID={`step-${step.id}`}>
          <Tick
            done={step.done}
            label={step.done ? t('tasks.markOpen', {title: step.title}) : t('tasks.markDone', {title: step.title})}
            onPress={() => onToggle(step)}
          />
          {changing?.id === step.id ? (
            <View style={gs.flex1}>
              <CustomInput
                colors={colors}
                input={changing.title}
                setInput={title => setChanging({id: step.id, title})}
                placeholder={t('tasks.stepsLabel')}
                autoFocus
                maxLength={maxLength}
                returnKeyType="done"
                onSubmitEditing={() => finish(step)}
                onBlur={() => finish(step)}
              />
            </View>
          ) : (
            <Pressable
              onPress={() => setChanging({id: step.id, title: step.title})}
              accessibilityRole="button"
              accessibilityLabel={t('tasks.changeStep', {title: step.title})}
              style={styles.words}>
              <PrimaryText
                token="body"
                color={step.done ? colors.secondaryText : undefined}
                style={step.done ? styles.done : undefined}>
                {step.title}
              </PrimaryText>
            </Pressable>
          )}
          <IconButton
            icon="x"
            color={colors.secondaryText}
            accessibilityLabel={t('tasks.removeStep', {title: step.title})}
            onPress={() => onRemove(step)}
          />
        </View>
      ))}
      <CustomInput
        colors={colors}
        input={pending}
        setInput={onPending}
        placeholder={t('tasks.addStep')}
        leading="plus"
        autoCapitalize="sentences"
        autoFocus={autoFocus}
        maxLength={maxLength}
        returnKeyType="next"
        onSubmitEditing={onAdd}
        onBlur={onAdd}
        testID="add-step"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  step: {gap: SPACE.md, minHeight: MIN_TOUCH, paddingLeft: SPACE.xs},
  words: {flex: 1, minHeight: MIN_TOUCH, justifyContent: 'center'},
  done: {textDecorationLine: 'line-through'},
});
