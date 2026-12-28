import React from 'react';
import {Keyboard} from 'react-native';
import {useTranslation} from 'react-i18next';
import {DateTimePickerAndroid} from '@react-native-community/datetimepicker';
import {FieldFrame} from '../atoms/FieldFrame';
import {Icon} from '../atoms/Icons';
import {PrimaryText} from '../atoms/PrimaryText';
import {useThemeColors} from '../hooks/useThemeColors';
import {formatDate, toDayKey} from '../../domain/dates';
import {formatDisplayDate, phoneUses24HourClock} from '../../platform/dateFormat';

interface TimeOfDateFieldProps {
  label: string;
  /** A stored date, 'YYYY-MM-DDTHH:mm:ss'. */
  value: string;
  /** The same day at the time picked. */
  onChange: (value: string) => void;
  testID?: string;
}

/** The time of a stored date, beside the field with its day (DatePicker, which keeps the time). */
export const TimeOfDateField: React.FC<TimeOfDateFieldProps> = ({label, value, onChange, testID}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  // An old record may say the day alone.
  const said = /T\d{2}:\d{2}/.test(value);
  const at = new Date(said ? value : `${toDayKey(value)}T12:00:00`);
  const time = said ? formatDisplayDate(at, 'time') : '–';
  const pick = () => {
    Keyboard.dismiss();
    DateTimePickerAndroid.open({
      value: at,
      mode: 'time',
      is24Hour: phoneUses24HourClock() ?? true,
      positiveButton: {label: t('common.ok'), textColor: colors.accent},
      negativeButton: {label: t('common.cancel'), textColor: colors.primaryText},
      onChange: (event, picked) => {
        // The time it has already is no change: Back must not ask about one.
        if (event.type === 'set' && picked && !(said && formatDate(picked, 'HH:mm') === formatDate(at, 'HH:mm'))) {
          onChange(`${toDayKey(value)}T${formatDate(picked, 'HH:mm')}:00`);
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
      <PrimaryText token="body" variant="number">
        {time}
      </PrimaryText>
    </FieldFrame>
  );
};
