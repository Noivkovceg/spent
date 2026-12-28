import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {firstRepeatDay, type TaskRepeat} from '../../../domain/taskRepeat';
import {REPEAT_UNITS, type RepeatUnit} from '../../../domain/time';
import type {IsoDay} from '../../../domain/types';
import {bitOf, hasWeekday, NO_DAYS, toggleWeekday, weekdayOf, weekFrom} from '../../../domain/weekdays';
import {repeatWords} from '../../../i18n/planWords';
import {formatDisplayDate, getWeekdayNames, getWeekdayShortNames} from '../../../platform/dateFormat';
import {weekStartOffset, weekStartPreference} from '../../../platform/weekStart';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {Stepper} from '../../../ui/atoms/Stepper';
import {ChoiceChips} from '../../../ui/molecules/ChoiceChips';
import {usePreference} from '../../../ui/hooks/usePreference';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {MIN_TOUCH, RADIUS, SPACE, gs} from '../../../ui/globalStyles';

interface RepeatFieldProps {
  value: TaskRepeat | null;
  onChange: (value: TaskRepeat | null) => void;
  /** The day the task is for: its weekday and its day of the month are where a repeat starts from. */
  day: IsoDay;
}

const LABELS = {
  day: 'tasks.repeatDay',
  week: 'tasks.repeatWeek',
  month: 'tasks.repeatMonth',
  year: 'tasks.repeatYear',
} as const satisfies Record<RepeatUnit, string>;
/** The most a stepper is worth pressing to. */
const MOST = 30;

/** How something comes round again, and the same in words under it. */
export const RepeatField: React.FC<RepeatFieldProps> = ({value, onChange, day}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const weekStart = usePreference(weekStartPreference);
  const names = getWeekdayNames();
  const short = getWeekdayShortNames();
  const days = value?.days || bitOf(weekdayOf(day));
  const words = value === null ? '' : repeatWords(value, day, t);
  const first = value === null ? day : firstRepeatDay(value, day);

  return (
    <>
      <ChoiceChips<RepeatUnit | 'never'>
        choices={[
          {key: 'never', label: t('tasks.repeatNever')},
          ...REPEAT_UNITS.map(unit => ({key: unit, label: t(LABELS[unit])})),
        ]}
        value={value?.unit ?? 'never'}
        onChange={unit =>
          onChange(
            unit === 'never'
              ? null
              : {every: value?.every ?? 1, unit, days: unit === 'week' ? bitOf(weekdayOf(day)) : null},
          )
        }
      />
      {value === null ? null : (
        <View style={[styles.result, {backgroundColor: colors.containerColor}]}>
          <View style={[gs.rowCenter, gs.gap8]}>
            <PrimaryText token="body" weight="semibold" accessibilityLiveRegion="polite" style={gs.flex1}>
              {words}
            </PrimaryText>
            <Stepper
              value={value.every}
              min={1}
              max={MOST}
              onChange={every => onChange({...value, every})}
              label={words}
              fewerLabel={t('tasks.moreOften')}
              moreLabel={t('tasks.lessOften')}
            />
          </View>
          {value.unit === 'week' ? (
            <View style={styles.week} accessibilityLabel={t('tasks.weekdaysLabel')}>
              {weekFrom(weekStartOffset(weekStart)).map(weekday => {
                const on = hasWeekday(days, weekday);
                return (
                  <Pressable
                    key={weekday}
                    onPress={() => {
                      const next = toggleWeekday(days, weekday);
                      // A week with no day in it never comes: the last one stays.
                      if (next !== NO_DAYS) {
                        onChange({...value, days: next});
                      }
                    }}
                    accessibilityRole="checkbox"
                    accessibilityState={{checked: on}}
                    accessibilityLabel={names[weekday]}
                    style={styles.target}>
                    <View style={[styles.day, {backgroundColor: on ? colors.accent : colors.controlFill}]}>
                      <PrimaryText
                        token="micro"
                        weight="semibold"
                        color={on ? colors.onAccent : colors.secondaryText}
                        maxFontSizeMultiplier={1.2}>
                        {short[weekday]}
                      </PrimaryText>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          {first === day ? null : (
            <PrimaryText token="meta" color={colors.secondaryText}>
              {t('tasks.firstOn', {day: formatDisplayDate(first, 'weekdayDayMonth')})}
            </PrimaryText>
          )}
        </View>
      )}
    </>
  );
};

const styles = StyleSheet.create({
  result: {borderRadius: RADIUS.card, paddingLeft: SPACE.lg, paddingRight: SPACE.sm, paddingVertical: SPACE.sm},
  week: {flexDirection: 'row', justifyContent: 'space-between', paddingRight: SPACE.sm},
  target: {minHeight: MIN_TOUCH, flex: 1, alignItems: 'center', justifyContent: 'center'},
  day: {width: 38, height: 38, borderRadius: RADIUS.full, alignItems: 'center', justifyContent: 'center'},
});
