import React from 'react';
import {Keyboard} from 'react-native';
import {useTranslation} from 'react-i18next';
import {DateTimePickerAndroid} from '@react-native-community/datetimepicker';
import {FieldFrame} from '../../../ui/atoms/FieldFrame';
import {Icon} from '../../../ui/atoms/Icons';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {formatDisplayDate, phoneUses24HourClock} from '../../../platform/dateFormat';

interface TimeOfDayFieldProps {
  label: string;
  /** Minutes after midnight. */
  value: number;
  onChange: (minute: number) => void;
  testID?: string;
}

/** A time of day, whatever the date: a button that opens the phone's clock. */
export const TimeOfDayField: React.FC<TimeOfDayFieldProps> = ({label, value, onChange, testID}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  // On a day with no clock change, so every minute exists and reads as itself.
  const at = new Date(2024, 0, 10, Math.floor(value / 60), value % 60);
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
      testID={testID}
      leading={<Icon name="clock" size={18} color={colors.secondaryText} />}
      button={{onPress: pick, accessibilityLabel: t('common.fieldValue', {field: label, value: time})}}>
      <PrimaryText token="body" weight="semibold" variant="number">
        {time}
      </PrimaryText>
    </FieldFrame>
  );
};
