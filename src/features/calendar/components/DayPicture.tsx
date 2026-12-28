import React, {useMemo} from 'react';
import {StyleSheet, View} from 'react-native';
import {useTheme} from '../../../ui/context/ThemeContext';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {useTimeCategories} from '../../../ui/hooks/useTimeCategories';
import type {CalendarDay} from '../../../domain/calendarDay';
import {stripesOf, type Stripe} from '../../../domain/dayStripes';
import {daySpan} from '../../../domain/time';
import {blockTints} from '../timelineLook';

const HEIGHT = 60;
const LANE = 5;

const placeOf = ({from, to}: Stripe) => ({top: from * HEIGHT, height: (to - from) * HEIGHT});

/** A day the size of a stamp, midnight at the top: its time blocks down the side, what was done beside them. */
export const DayPicture: React.FC<{picture: CalendarDay}> = React.memo(({picture}) => {
  const colors = useThemeColors();
  const {isDark} = useTheme();
  const categoryOf = useTimeCategories();
  const {blocks, done} = useMemo(() => {
    const window = daySpan(picture.day);
    return {
      blocks: stripesOf(picture.blocks, window),
      done: stripesOf(
        picture.done.map(thing => ({
          start: thing.start,
          end: thing.end,
          color:
            categoryOf(thing.kind === 'entry' ? thing.entry.categoryId : thing.task.categoryId)?.color ??
            colors.secondaryText,
        })),
        window,
      ),
    };
  }, [picture, categoryOf, colors.secondaryText]);
  return (
    <View style={[styles.day, {backgroundColor: colors.containerColor}]}>
      {blocks.map(stripe => {
        const {wash, strip} = blockTints(stripe.color, isDark);
        return (
          <View key={stripe.from} style={[styles.block, placeOf(stripe), {backgroundColor: wash}]}>
            <View style={[styles.lane, {backgroundColor: strip}]} />
          </View>
        );
      })}
      {done.map(stripe => (
        <View key={stripe.from} style={[styles.done, placeOf(stripe), {backgroundColor: stripe.color}]} />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  day: {height: HEIGHT, borderRadius: 8, overflow: 'hidden'},
  block: {position: 'absolute', left: 0, right: 0},
  lane: {position: 'absolute', left: 0, top: 0, bottom: 0, width: LANE},
  done: {position: 'absolute', left: LANE + 2, right: 0},
});
