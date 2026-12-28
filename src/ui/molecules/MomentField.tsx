import React from 'react';
import {Keyboard, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {DateTimePickerAndroid} from '@react-native-community/datetimepicker';
import {FieldFrame} from '../atoms/FieldFrame';
import {Icon} from '../atoms/Icons';
import {PrimaryText} from '../atoms/PrimaryText';
import {useThemeColors} from '../hooks/useThemeColors';
import {formatDisplayDate, phoneUses24HourClock} from '../../platform/dateFormat';
import {momentOn} from '../../domain/dates';
import {SPACE} from '../globalStyles';

interface MomentFieldProps {
  /** "Started", "Ended". */
  label: string;
  /** Epoch milliseconds. */
  value: number;
  onChange: (value: number) => void;
  error?: string;
  testID?: string;
}

/** A moment as two buttons, its time and its day. The time comes first: it is what gets corrected. */
export const MomentField: React.FC<MomentFieldProps> = ({label, value, onChange, error, testID}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const at = new Date(value);
  const time = formatDisplayDate(at, 'time');
  const day = formatDisplayDate(at, 'weekdayDayMonth');

  const pick = (mode: 'date' | 'time') => {
    Keyboard.dismiss();
    DateTimePickerAndroid.open({
      value: at,
      mode,
      is24Hour: phoneUses24HourClock() ?? true,
      maximumDate: mode === 'date' ? new Date() : undefined,
      positiveButton: {label: t('common.ok'), textColor: colors.accent},
      negativeButton: {label: t('common.cancel'), textColor: colors.primaryText},
      onChange: (event, picked) => {
        if (event.type !== 'set' || !picked) {
          return;
        }
        // Only the half that was picked changes; the other keeps its own value.
        if (mode === 'date') {
          onChange(momentOn(picked, new Date(value)).getTime());
          return;
        }
        const next = new Date(value);
        next.setHours(picked.getHours(), picked.getMinutes(), 0, 0);
        onChange(next.getTime());
      },
    });
  };

  return (
    <View style={styles.block} testID={testID}>
      <PrimaryText token="meta" color={colors.secondaryText} style={styles.label}>
        {label}
      </PrimaryText>
      <View style={styles.row}>
        <FieldFrame
          focused={false}
          error={error}
          style={styles.time}
          testID={testID ? `${testID}-time` : undefined}
          leading={<Icon name="clock" size={18} color={colors.secondaryText} />}
          button={{
            onPress: () => pick('time'),
            accessibilityLabel: t('common.fieldValue', {field: label, value: time}),
          }}>
          <PrimaryText token="body" weight="semibold" variant="number">
            {time}
          </PrimaryText>
        </FieldFrame>
        <FieldFrame
          focused={false}
          style={styles.day}
          testID={testID ? `${testID}-day` : undefined}
          leading={<Icon name="calendar" size={18} color={colors.secondaryText} />}
          button={{
            onPress: () => pick('date'),
            accessibilityLabel: t('common.fieldValue', {field: label, value: day}),
          }}>
          <PrimaryText token="body" style={styles.words}>
            {day}
          </PrimaryText>
        </FieldFrame>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  block: {marginTop: SPACE.md},
  label: {marginBottom: 6},
  row: {flexDirection: 'row', gap: SPACE.sm, alignItems: 'flex-start'},
  time: {flex: 1},
  day: {flex: 1.3},
  words: {flexShrink: 1},
});
