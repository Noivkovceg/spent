import React from 'react';
import {Keyboard, StyleSheet} from 'react-native';
import {useTranslation} from 'react-i18next';
import {DateTimePickerAndroid} from '@react-native-community/datetimepicker';
import {FieldFrame} from '../../../ui/atoms/FieldFrame';
import {Icon} from '../../../ui/atoms/Icons';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {formatDisplayDate, phoneUses24HourClock} from '../../../platform/dateFormat';

interface ClockFieldProps {
  /** "Starts", "Ends". */
  label: string;
  /** Minutes after midnight. */
  minute: number;
  onChange: (minute: number) => void;
  /** Said beside the time where it is not on the day everybody expects: "Sat". */
  day?: string;
  testID: string;
}

/** A time of day with no date to it: a block's start or end. */
export const ClockField: React.FC<ClockFieldProps> = ({label, minute, onChange, day, testID}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  // Any day will do: only its clock is read.
  const at = new Date(2026, 0, 5, 0, minute);
  const time = formatDisplayDate(at, 'time');
  const pick = () => {
    Keyboard.dismiss();
    DateTimePickerAndroid.open({
      value: at,
      mode: 'time',
      is24Hour: phoneUses24HourClock() ?? true,
      positiveButton: {label: t('common.ok'), textColor: colors.accent},
      negativeButton: {label: t('common.cancel'), textColor: colors.primaryText},
      onChange: (event, picked) => {
        if (event.type === 'set' && picked) {
          onChange(picked.getHours() * 60 + picked.getMinutes());
        }
      },
    });
  };
  return (
    <FieldFrame
      label={label}
      focused={false}
      style={styles.field}
      testID={testID}
      leading={<Icon name="clock" size={18} color={colors.secondaryText} />}
      button={{
        onPress: pick,
        accessibilityLabel: t('common.fieldValue', {field: label, value: day ? `${time}, ${day}` : time}),
      }}>
      <PrimaryText token="body" weight="semibold" variant="number">
        {time}
      </PrimaryText>
      {day ? (
        <PrimaryText token="meta" color={colors.secondaryText} numberOfLines={1} style={styles.day}>
          {day}
        </PrimaryText>
      ) : null}
    </FieldFrame>
  );
};

const styles = StyleSheet.create({
  field: {flex: 1},
  day: {flexShrink: 1},
});
