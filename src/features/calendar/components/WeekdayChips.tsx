import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {Pill} from '../../../ui/atoms/Pill';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {usePreference} from '../../../ui/hooks/usePreference';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {MIN_TOUCH, RADIUS, SPACE} from '../../../ui/globalStyles';
import {EVERY_DAY, WORK_DAYS, hasWeekday, toggleWeekday, weekFrom, type WeekdayBits} from '../../../domain/weekdays';
import {getWeekdayNames, getWeekdayShortNames} from '../../../platform/dateFormat';
import {weekStartOffset, weekStartPreference} from '../../../platform/weekStart';

interface WeekdayChipsProps {
  days: WeekdayBits;
  onChange: (days: WeekdayBits) => void;
}

/** The days of the week a block is on: seven to tap, and the two usual answers under them. */
export const WeekdayChips: React.FC<WeekdayChipsProps> = ({days, onChange}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const first = weekStartOffset(usePreference(weekStartPreference));
  const names = getWeekdayNames();
  const short = getWeekdayShortNames();
  return (
    <>
      <View style={styles.row}>
        {weekFrom(first).map(weekday => {
          const on = hasWeekday(days, weekday);
          return (
            <Pressable
              key={weekday}
              onPress={() => onChange(toggleWeekday(days, weekday))}
              accessibilityRole="checkbox"
              accessibilityState={{checked: on}}
              accessibilityLabel={names[weekday] ?? ''}
              testID={`weekday-${weekday}`}
              style={[styles.day, {backgroundColor: on ? colors.accent : colors.controlFill}]}>
              <PrimaryText
                token="meta"
                weight="semibold"
                color={on ? colors.onAccent : colors.secondaryText}
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}>
                {short[weekday] ?? ''}
              </PrimaryText>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.quick}>
        <Pill
          tone={days === WORK_DAYS ? 'primary' : 'quiet'}
          label={t('schedule.workDays')}
          onPress={() => onChange(WORK_DAYS)}
          testID="work-days"
        />
        <Pill
          tone={days === EVERY_DAY ? 'primary' : 'quiet'}
          label={t('schedule.everyDay')}
          onPress={() => onChange(EVERY_DAY)}
          testID="every-day"
        />
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  row: {flexDirection: 'row', gap: SPACE.xs},
  day: {flex: 1, minHeight: MIN_TOUCH, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center'},
  quick: {flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.sm, marginTop: SPACE.md},
});
