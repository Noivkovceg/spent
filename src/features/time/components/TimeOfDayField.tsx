import React from 'react';
import {Keyboard, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {DateTimePickerAndroid} from '@react-native-community/datetimepicker';
import {momentOfMinute} from '../../../domain/blocks';
import type {IsoDay} from '../../../domain/types';
import {formatDisplayDate, phoneUses24HourClock} from '../../../platform/dateFormat';
import {FieldFrame} from '../../../ui/atoms/FieldFrame';
import {IconButton} from '../../../ui/atoms/IconButton';
import {Icon} from '../../../ui/atoms/Icons';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {SPACE, gs} from '../../../ui/globalStyles';

interface TimeOfDayFieldProps {
  /** The day it is on; a time is shown as that day's clock shows it. */
  day: IsoDay;
  /** Minutes after midnight, or null for no time. */
  value: number | null;
  onChange: (value: number | null) => void;
}

/** What the picker opens on when no time was chosen. */
const NINE = 9 * 60;

/** The time of day something starts at, and a way to take it off again. */
export const TimeOfDayField: React.FC<TimeOfDayFieldProps> = ({day, value, onChange}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const words = value === null ? t('tasks.pickTime') : formatDisplayDate(new Date(momentOfMinute(day, value)), 'time');
  const pick = () => {
    Keyboard.dismiss();
    DateTimePickerAndroid.open({
      value: new Date(momentOfMinute(day, value ?? NINE)),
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
    <View style={[gs.rowCenter, gs.gap8]}>
      <FieldFrame
        focused={false}
        style={styles.field}
        testID="task-time"
        leading={<Icon name="clock" size={18} color={colors.secondaryText} />}
        button={{
          onPress: pick,
          accessibilityLabel: t('common.fieldValue', {field: t('tasks.timeLabel'), value: words}),
        }}>
        <PrimaryText
          token="body"
          weight={value === null ? 'medium' : 'semibold'}
          variant="number"
          color={value === null ? colors.secondaryText : undefined}>
          {words}
        </PrimaryText>
      </FieldFrame>
      {value === null ? null : (
        <IconButton icon="x" accessibilityLabel={t('tasks.noTime')} onPress={() => onChange(null)} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  field: {flex: 1, maxWidth: 220, marginRight: SPACE.xs},
});
