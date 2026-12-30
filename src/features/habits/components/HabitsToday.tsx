import React, {useMemo, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import Animated, {LayoutAnimationConfig} from 'react-native-reanimated';
import {useTranslation} from 'react-i18next';
import {Row} from '../../../ui/molecules/Row';
import {SectionHeader} from '../../../ui/molecules/SectionHeader';
import {SPACE, gs} from '../../../ui/globalStyles';
import {APPEAR, MAKE_ROOM, VANISH} from '../../../ui/motion';
import {useCelebrateAllDone} from '../../../ui/hooks/useCelebrateAllDone';
import {useToday} from '../../../ui/hooks/useFreshWhileFocused';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import type {IsoDay} from '../../../domain/types';
import {navigate} from '../../../platform/navigationUtils';
import {useHabitList} from '../hooks/useHabitList';
import {useHabits} from '../hooks/useHabits';
import {useHabitTicking} from '../hooks/useHabitTicking';
import {HabitRow} from './HabitRow';

/** Past this many, those already done fold away: Today has more on it than habits. */
const FOLD_FROM = 6;

const openHabit = (habitId: string) => navigate('HabitScreen', {habitId});

/** On Today: the day's habits, to tick off, those still to do first. */
export const HabitsToday: React.FC<{day: IsoDay}> = ({day}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const today = useToday();
  const list = useHabits(day);
  const {tap, openDay} = useHabitTicking();
  const {openMenu} = useHabitList();
  const [doneShown, setDoneShown] = useState(false);
  const days = useMemo(() => [day], [day]);

  // A habit begun later was not there yet on a day gone by.
  const due = (list?.habits ?? []).filter(item => item.onDay.due && (day === today || item.days !== null));
  const left = due.filter(({onDay}) => onDay.left);
  const done = due.filter(({onDay}) => !onDay.left);
  useCelebrateAllDone(`habits ${day}`, left.length, done.length);
  if (due.length === 0) {
    return null;
  }
  const folds = due.length > FOLD_FROM && done.length > 0;
  const shown = folds && !doneShown ? left : [...left, ...done];
  const count = {count: left.length};
  return (
    <View testID="habits-today">
      <SectionHeader
        title={t('habits.title')}
        trailing={
          left.length === 0 ? t('habits.allDone') : day === today ? t('habits.left', count) : t('habits.notDone', count)
        }
      />
      <Animated.View layout={MAKE_ROOM} style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
        <LayoutAnimationConfig skipEntering skipExiting>
          {shown.map((item, i) => (
            <Animated.View key={item.habit.id} layout={MAKE_ROOM} entering={APPEAR} exiting={VANISH}>
              {i > 0 ? <View style={[styles.divider, {backgroundColor: colors.divider}]} /> : null}
              <HabitRow item={item} days={days} onOpen={openHabit} onMenu={openMenu} onTap={tap} onOpenDay={openDay} />
            </Animated.View>
          ))}
        </LayoutAnimationConfig>
        {folds ? (
          <Row
            icon={doneShown ? 'chevron-down' : 'check'}
            title={doneShown ? t('habits.hideDone') : t('habits.showDone', {count: done.length})}
            onPress={() => setDoneShown(on => !on)}
            chevron={false}
            testID="habits-done-toggle"
          />
        ) : null}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {overflow: 'hidden', paddingRight: SPACE.xs},
  divider: {height: 1, marginLeft: SPACE.md, marginRight: SPACE.sm},
});
