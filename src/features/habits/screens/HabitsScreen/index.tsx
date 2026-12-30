import React, {useCallback, useMemo, useState} from 'react';
import {ScrollView, StyleSheet, View, useWindowDimensions, type ScrollViewInstance} from 'react-native';
import {useTranslation} from 'react-i18next';
import {AddFab} from '../../../../ui/atoms/AddFab';
import {Pill} from '../../../../ui/atoms/Pill';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {ChoiceChips} from '../../../../ui/molecules/ChoiceChips';
import {HintDisclosure} from '../../../../ui/molecules/HintDisclosure';
import {ListSection} from '../../../../ui/molecules/ListSection';
import {ReorderList} from '../../../../ui/molecules/ReorderList';
import {BackToNow} from '../../../../ui/molecules/BackToNow';
import {TurnPages} from '../../../../ui/molecules/TurnPages';
import {useTabAgain} from '../../../../ui/hooks/useTabAgain';
import {Row} from '../../../../ui/molecules/Row';
import {SectionHeader} from '../../../../ui/molecules/SectionHeader';
import {useListEndSpace} from '../../../../ui/context/BottomBarContext';
import {useCelebrateAllDone} from '../../../../ui/hooks/useCelebrateAllDone';
import {useFabScroll} from '../../../../ui/hooks/useFabScroll';
import {useToday} from '../../../../ui/hooks/useFreshWhileFocused';
import {usePreference} from '../../../../ui/hooks/usePreference';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {SPACE, gs} from '../../../../ui/globalStyles';
import {shiftIsoDay} from '../../../../domain/dates';
import type {IsoDay} from '../../../../domain/types';
import {logRejection} from '../../../../platform/errorLog';
import {navigate} from '../../../../platform/navigationUtils';
import {HabitDayNames} from '../../components/HabitDayNames';
import {HabitRow} from '../../components/HabitRow';
import {HabitsEmpty} from '../../components/HabitsEmpty';
import {arrangeHabits, daysThatFit, habitsViewPreference, type HabitsView} from '../../habitsView';
import {useHabitList} from '../../hooks/useHabitList';
import {useHabits} from '../../hooks/useHabits';
import {useHabitTicking} from '../../hooks/useHabitTicking';

/** With fewer than this there is nothing to sort. */
const SORT_FROM = 3;

const addHabit = () => navigate('HabitFormScreen', {});
const importHabits = () => navigate('LoopImportScreen');
const openHabit = (habitId: string) => navigate('HabitScreen', {habitId});

/** The Habits tab. `suggestions`: when there is time for them, handed over by the review feature. */
export const HabitsScreen: React.FC<{suggestions?: React.ComponentType}> = ({suggestions: Suggestions}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const today = useToday();
  const {width, fontScale} = useWindowDimensions();
  const listEnd = useListEndSpace();
  const fabScroll = useFabScroll();
  const list = useHabits(today);
  const {tap, openDay} = useHabitTicking();
  const {reorder, takeReady, bringBack, openMenu} = useHabitList();
  const chosen = usePreference(habitsViewPreference);
  const [reordering, setReordering] = useState(false);
  const [archivedShown, setArchivedShown] = useState(false);

  const habits = list?.habits;
  const sortable = (habits?.length ?? 0) >= SORT_FROM;
  // A choice made among many is not kept hidden from someone left with two.
  const view: HabitsView = sortable ? chosen : 'mine';
  const shown = useMemo(() => arrangeHabits(habits ?? [], view), [habits, view]);
  const count = daysThatFit(width, fontScale);
  // Sideways are the days before, a screenful at a time: a tick forgotten last week is two swipes away.
  const [last, setLast] = useState<IsoDay | null>(null);
  const until = last !== null && last < today ? last : today;
  const days = useMemo(() => Array.from({length: count}, (_, i) => shiftIsoDay(until, i + 1 - count)), [count, until]);
  const turn = useCallback(
    (delta: -1 | 1) => {
      const next = shiftIsoDay(until, delta * count);
      setLast(next >= today ? null : next);
    },
    [until, count, today],
  );
  const goToday = useCallback(() => setLast(null), []);
  const again = useTabAgain<ScrollViewInstance>(goToday, fabScroll.onScroll);
  const left = habits?.filter(({onDay}) => onDay.left).length ?? 0;
  useCelebrateAllDone(`habits ${today}`, left, habits?.filter(({onDay}) => onDay.due && !onDay.left).length ?? 0);

  const choose = useCallback((next: HabitsView) => {
    setReordering(false);
    habitsViewPreference.set(next);
  }, []);

  return (
    <>
      <PrimaryView colors={colors} useBottomPadding={false} useSidePadding={false}>
        <TurnPages
          at={until}
          onTurn={turn}
          canGoForward={until < today}
          off={reordering || !habits?.length}
          head={
            <View style={gs.px16}>
              <AppBar variant="tab" title={t('habits.title')} />
            </View>
          }>
          <ScrollView
            ref={again.scroller}
            testID="habits-scroll"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[gs.px16, {paddingBottom: listEnd}]}
            onScroll={again.onScroll}
            scrollEventThrottle={fabScroll.scrollEventThrottle}>
            {habits && habits.length > 0 ? (
              <PrimaryText
                token="body"
                color={colors.secondaryText}
                style={styles.left}
                accessibilityLiveRegion="polite">
                {left === 0 ? t('habits.allDone') : t('habits.left', {count: left})}
              </PrimaryText>
            ) : null}
            {Suggestions ? <Suggestions /> : null}

            {sortable ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.chips}
                contentContainerStyle={styles.chipsRow}>
                <ChoiceChips<HabitsView>
                  oneRow
                  choices={[
                    {key: 'mine', label: t('habits.viewMine')},
                    {key: 'todo', label: t('habits.viewTodo')},
                    {key: 'strong', label: t('habits.viewStrong')},
                    {key: 'name', label: t('habits.viewName')},
                  ]}
                  value={view}
                  onChange={choose}
                />
              </ScrollView>
            ) : null}

            {habits?.length === 0 ? (
              <HabitsEmpty onAdd={addHabit} onImport={importHabits} onTake={ready => logRejection(takeReady(ready))} />
            ) : null}

            {reordering ? (
              <ReorderList
                items={shown.map(({habit}) => ({
                  id: habit.id,
                  label: habit.title,
                  icon: habit.icon ?? 'target',
                  color: habit.color,
                }))}
                colors={colors}
                onReorder={ids => logRejection(reorder(ids))}
              />
            ) : shown.length > 0 ? (
              <View style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
                <HabitDayNames days={days} today={today} onTurn={turn} />
                {shown.map((item, i) => (
                  <View key={item.habit.id}>
                    {i > 0 ? <View style={[styles.divider, {backgroundColor: colors.divider}]} /> : null}
                    <HabitRow
                      item={item}
                      days={days}
                      onOpen={openHabit}
                      onMenu={openMenu}
                      onTap={tap}
                      onOpenDay={openDay}
                    />
                  </View>
                ))}
              </View>
            ) : habits && habits.length > 0 ? (
              <View style={[gs.roundedCard, styles.done, {backgroundColor: colors.containerColor}]}>
                <PrimaryText token="body">{t('habits.allDone')}</PrimaryText>
              </View>
            ) : null}

            {habits && habits.length > 1 && view === 'mine' ? (
              <View style={styles.order}>
                <Pill
                  tone="quiet"
                  icon={reordering ? 'check' : 'arrow-up-down'}
                  label={reordering ? t('habits.orderDone') : t('habits.changeOrder')}
                  onPress={() => setReordering(on => !on)}
                />
                {reordering ? (
                  <PrimaryText token="meta" color={colors.secondaryText} style={gs.flex1}>
                    {t('habits.orderHint')}
                  </PrimaryText>
                ) : null}
              </View>
            ) : null}
            {habits && habits.length > 0 && !reordering ? (
              <View style={styles.hint}>
                <HintDisclosure id="habits.tap" text={t('habits.tapHint')} />
              </View>
            ) : null}

            {list && list.archived.length > 0 && !reordering ? (
              <>
                <SectionHeader
                  title={t('habits.archivedHeading')}
                  trailing={String(list.archived.length)}
                  expanded={archivedShown}
                  onPress={() => setArchivedShown(on => !on)}
                  testID="archived-habits"
                />
                {archivedShown ? (
                  <ListSection>
                    {list.archived.map(habit => (
                      <Row
                        key={habit.id}
                        dynamicIcon={habit.icon ?? 'target'}
                        tint={habit.color}
                        title={habit.title}
                        dimmed
                        onPress={() => openHabit(habit.id)}
                        trailing={
                          <Pill
                            tone="quiet"
                            label={t('habits.bringBack')}
                            onPress={() => logRejection(bringBack(habit))}
                          />
                        }
                        chevron={false}
                        accessibilityActions={[{name: 'bringBack', label: t('habits.bringBack')}]}
                        onAccessibilityAction={event => {
                          if (event.nativeEvent.actionName === 'bringBack') {
                            logRejection(bringBack(habit));
                          }
                        }}
                      />
                    ))}
                  </ListSection>
                ) : null}
              </>
            ) : null}

            {habits && habits.length > 0 && !reordering ? (
              <ListSection style={styles.more}>
                <Row
                  icon="plus"
                  tint={colors.accent}
                  title={t('habits.add')}
                  onPress={addHabit}
                  chevron={false}
                  testID="add-habit"
                />
                <Row icon="download" title={t('habits.import')} onPress={importHabits} testID="habits-import" />
              </ListSection>
            ) : null}
          </ScrollView>
        </TurnPages>
      </PrimaryView>
      <BackToNow away={until < today} label={t('time.today')} onPress={goToday} />
      <AddFab
        kind="habit"
        onPress={addHabit}
        label={t('habits.add')}
        colors={colors}
        hidden={reordering || !habits || habits.length === 0}
        scrolledAway={fabScroll.fabAway}
      />
    </>
  );
};

const styles = StyleSheet.create({
  left: {marginBottom: SPACE.md},
  // The chips run to the screen's edges, their first one on the gutter.
  chips: {marginHorizontal: -SPACE.lg},
  chipsRow: {paddingHorizontal: SPACE.lg},
  card: {overflow: 'hidden', paddingRight: SPACE.xs},
  done: {padding: SPACE.lg},
  divider: {height: 1, marginLeft: SPACE.md, marginRight: SPACE.sm},
  order: {flexDirection: 'row', alignItems: 'center', gap: SPACE.md, marginTop: SPACE.md},
  hint: {marginTop: SPACE.sm},
  more: {marginTop: SPACE.lg},
});
