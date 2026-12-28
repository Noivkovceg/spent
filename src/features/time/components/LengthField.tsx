import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {lengthWords} from '../../../i18n/planWords';
import {CustomInput} from '../../../ui/atoms/CustomInput';
import {ChoiceChips} from '../../../ui/molecules/ChoiceChips';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';

interface LengthFieldProps {
  /** Minutes, or null when it was not said. */
  value: number | null;
  onChange: (value: number | null) => void;
}

/** The lengths most tasks have, in minutes. */
const USUAL = [15, 30, 45, 60, 90, 120];
const OTHER = -1;
const NOT_SAID = 0;
/** 60 days in minutes: taskService's own limit. */
const MOST_DIGITS = 5;
const MOST_MINUTES = 86_400;

/** How long something should take: a tap for the usual lengths, minutes for any other. */
export const LengthField: React.FC<LengthFieldProps> = ({value, onChange}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const [typing, setTyping] = useState(value !== null && !USUAL.includes(value));
  const choose = (key: number) => {
    setTyping(key === OTHER);
    if (key !== OTHER) {
      onChange(key === NOT_SAID ? null : key);
    }
  };
  return (
    <>
      <ChoiceChips<number>
        choices={[
          {key: NOT_SAID, label: t('tasks.lengthOpen')},
          ...USUAL.map(minutes => ({key: minutes, label: lengthWords(minutes, t)})),
          {key: OTHER, label: t('tasks.lengthOther')},
        ]}
        value={typing ? OTHER : (value ?? NOT_SAID)}
        onChange={choose}
      />
      {typing ? (
        <View style={styles.other}>
          <CustomInput
            colors={colors}
            label={t('tasks.minutesLabel')}
            input={value === null ? '' : String(value)}
            setInput={words => {
              const minutes = Number(words.replace(/\D/g, '').slice(0, MOST_DIGITS));
              onChange(minutes > 0 ? Math.min(minutes, MOST_MINUTES) : null);
            }}
            keyboardType="number-pad"
            testID="task-minutes"
          />
        </View>
      ) : null}
    </>
  );
};

const styles = StyleSheet.create({
  other: {maxWidth: 160},
});
