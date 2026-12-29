import React from 'react';
import {Icon} from '../../../ui/atoms/Icons';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import type {CalendarDay} from '../../../domain/calendarDay';

/** A small pen beside a day's date: something was written about it. The day's own words say it to a screen reader. */
export const DiaryMark: React.FC<{picture: CalendarDay}> = ({picture}) => {
  const colors = useThemeColors();
  return picture.diary.length > 0 ? <Icon name="pencil" size={11} color={colors.secondaryText} /> : null;
};
