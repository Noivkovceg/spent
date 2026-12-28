import React, {useMemo} from 'react';
import {StyleSheet, View} from 'react-native';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useTheme} from '../../../ui/context/ThemeContext';
import {usePreference} from '../../../ui/hooks/usePreference';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {SPACE, gs} from '../../../ui/globalStyles';
import {placeBlocks, type BlockRuleData} from '../../../domain/blocks';
import {shiftIsoDay} from '../../../domain/dates';
import {layOutBands} from '../../../domain/dayLayout';
import {daysOf} from '../../../domain/period';
import {HOUR_MS, daySpan} from '../../../domain/time';
import {weekOf} from '../../../domain/timeReport';
import type {IsoDay} from '../../../domain/types';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {weekStartOffset, weekStartPreference} from '../../../platform/weekStart';
import {blockTints, anyHourLabel} from '../timelineLook';

const HEIGHT = 192;
const EVERY = 6;

/** The usual week, small: seven days of blocks from midnight to midnight. The list under it says the same in words. */
export const WeekPicture: React.FC<{rules: readonly BlockRuleData[]; today: IsoDay}> = ({rules, today}) => {
  const colors = useThemeColors();
  const {isDark} = useTheme();
  const weekStart = usePreference(weekStartPreference);
  const days = useMemo(() => daysOf(weekOf(today, weekStartOffset(weekStart))), [today, weekStart]);
  // A rule that begins today holds all week here: this is the plan, not what has happened.
  const usual = useMemo(() => {
    const before = shiftIsoDay(days[0] ?? today, -1);
    return rules.map(rule => ({...rule, fromDay: before, untilDay: null}));
  }, [rules, days, today]);
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      testID="week-picture"
      style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
      <View style={styles.hours}>
        {Array.from({length: 24 / EVERY + 1}, (_, i) => i * EVERY).map(hour => (
          <PrimaryText
            key={hour}
            token="micro"
            variant="number"
            color={colors.secondaryText}
            numberOfLines={1}
            maxFontSizeMultiplier={1.1}
            style={[styles.hour, {top: HEAD + (hour / 24) * HEIGHT - 7}]}>
            {anyHourLabel(hour)}
          </PrimaryText>
        ))}
      </View>
      {days.map(day => {
        const window = daySpan(day);
        const scale = {window, hour: (HEIGHT * HOUR_MS) / (window.end - window.start)};
        return (
          <View key={day} style={styles.column}>
            <PrimaryText
              token="micro"
              color={colors.secondaryText}
              numberOfLines={1}
              maxFontSizeMultiplier={1.1}
              style={styles.name}>
              {formatDisplayDate(day, 'weekdayShort')}
            </PrimaryText>
            <View style={[styles.day, {backgroundColor: colors.primaryBackground}]}>
              {layOutBands(placeBlocks(usual, [], [day]), scale).map(({about, top, height}) => (
                <View
                  key={about.key}
                  style={[
                    styles.band,
                    {top, height: Math.max(2, height - 1), backgroundColor: blockTints(about.color, isDark).solid},
                  ]}
                />
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
};

const HEAD = 20;

const styles = StyleSheet.create({
  card: {flexDirection: 'row', gap: SPACE.xs, padding: SPACE.md, paddingBottom: SPACE.lg},
  hours: {width: 34},
  hour: {position: 'absolute', right: 2},
  column: {flex: 1},
  name: {height: HEAD, textAlign: 'center'},
  day: {height: HEIGHT, borderRadius: 6, overflow: 'hidden'},
  band: {position: 'absolute', left: 0, right: 0, borderRadius: 4},
});
