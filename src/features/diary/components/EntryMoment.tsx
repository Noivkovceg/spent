import React from 'react';
import {Keyboard, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {DateTimePickerAndroid} from '@react-native-community/datetimepicker';
import {momentOfMinute} from '../../../domain/blocks';
import {formatDate, parseDate} from '../../../domain/dates';
import type {IsoDay} from '../../../domain/types';
import {formatDisplayDate, phoneUses24HourClock} from '../../../platform/dateFormat';
import {Pill} from '../../../ui/atoms/Pill';
import {SPACE} from '../../../ui/globalStyles';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {clockOf} from '../diaryText';

/** What the clock opens on for an entry with no time. */
const NOON = 12 * 60;

interface EntryMomentProps {
  day: IsoDay;
  minute: number | null;
  onChange: (moment: {day?: IsoDay; minute?: number | null}) => void;
}

/** The day an entry is about, and the time of day if it has one: where it stands on the calendar. */
export const EntryMoment: React.FC<EntryMomentProps> = ({day, minute, onChange}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const buttons = {
    positiveButton: {label: t('common.ok'), textColor: colors.accent},
    negativeButton: {label: t('common.cancel'), textColor: colors.primaryText},
  };
  const pickDay = () => {
    Keyboard.dismiss();
    DateTimePickerAndroid.open({
      ...buttons,
      value: parseDate(day).toDate(),
      mode: 'date',
      onChange: (event, picked) => {
        if (event.type === 'set' && picked) {
          onChange({day: formatDate(picked) as IsoDay}); // formatDate's default shape is YYYY-MM-DD
        }
      },
    });
  };
  const pickTime = () => {
    Keyboard.dismiss();
    DateTimePickerAndroid.open({
      ...buttons,
      ...(minute === null ? {} : {neutralButton: {label: t('tasks.noTime'), textColor: colors.primaryText}}),
      value: new Date(momentOfMinute(day, minute ?? NOON)),
      mode: 'time',
      is24Hour: phoneUses24HourClock() ?? true,
      onChange: (event, picked) => {
        if (event.type === 'neutralButtonPressed') {
          onChange({minute: null});
        } else if (event.type === 'set' && picked) {
          onChange({minute: picked.getHours() * 60 + picked.getMinutes()});
        }
      },
    });
  };
  return (
    <View style={styles.row}>
      <Pill
        tone="quiet"
        icon="calendar"
        label={formatDisplayDate(day, 'weekdayDayMonth')}
        onPress={pickDay}
        testID="entry-day"
      />
      <Pill
        tone="quiet"
        icon="clock"
        label={minute === null ? t('tasks.partTime') : clockOf(day, minute)}
        onPress={pickTime}
        testID="entry-time"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  // 12 between the lines keeps the pills' 48 targets apart.
  row: {flexDirection: 'row', flexWrap: 'wrap', columnGap: SPACE.sm, rowGap: SPACE.md, paddingVertical: 6},
});
