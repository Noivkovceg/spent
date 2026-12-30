import {useCallback} from 'react';
import {DateTimePickerAndroid} from '@react-native-community/datetimepicker';
import {useTranslation} from 'react-i18next';
import {formatDate, parseDate} from '../../domain/dates';
import type {IsoDay} from '../../domain/types';
import {useThemeColors} from './useThemeColors';

/** Opens the phone's calendar on a day, to go to any other; `until` is the last that can be chosen. */
export const usePickDay = (onPick: (day: IsoDay) => void) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  return useCallback(
    (day: IsoDay, until?: IsoDay) => {
      DateTimePickerAndroid.open({
        value: parseDate(day).toDate(),
        mode: 'date',
        ...(until === undefined ? {} : {maximumDate: parseDate(until).toDate()}),
        positiveButton: {label: t('common.ok'), textColor: colors.accent},
        negativeButton: {label: t('common.cancel'), textColor: colors.primaryText},
        onChange: (event, date) => {
          if (event.type === 'set' && date) {
            onPick(formatDate(date) as IsoDay); // formatDate's default shape is YYYY-MM-DD
          }
        },
      });
    },
    [colors, onPick, t],
  );
};
