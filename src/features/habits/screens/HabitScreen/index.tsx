import React, {useEffect, useRef, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {useRoute, type RouteProp} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';
import {EVERY_DAY, hasWeekday, weekFrom} from '../../../../domain/weekdays';
import {momentOfMinute} from '../../../../domain/blocks';
import {formatDisplayDate, getWeekdayShortNames} from '../../../../platform/dateFormat';
import {formatPercent} from '../../../../platform/numberFormat';
import {goBack, navigate} from '../../../../platform/navigationUtils';
import {weekStartOffset, weekStartPreference} from '../../../../platform/weekStart';
import type {HomeStackParamList} from '../../../../navigation/types';
import {IconButton} from '../../../../ui/atoms/IconButton';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {HeroCard} from '../../../../ui/molecules/HeroCard';
import {HintDisclosure} from '../../../../ui/molecules/HintDisclosure';
import {RecordGate} from '../../../../ui/molecules/RecordGate';
import {SectionHeader} from '../../../../ui/molecules/SectionHeader';
import {ShowAll} from '../../../../ui/molecules/ShowAll';
import {usePreference} from '../../../../ui/hooks/usePreference';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {SPACE, gs} from '../../../../ui/globalStyles';
import {BestStreaks} from '../../components/BestStreaks';
import {HabitMonth} from '../../components/HabitMonth';
import {HistoryChart} from '../../components/HistoryChart';
import {StrengthChart} from '../../components/StrengthChart';
import {WeekdayChart} from '../../components/WeekdayChart';
import {useHabitPage, type HabitPage} from '../../hooks/useHabitPage';
import {useHabitTicking} from '../../hooks/useHabitTicking';
import {useHabitWords} from '../../hooks/useHabitWords';

/** Before this many days a habit's weekdays say nothing yet. */
const WEEKDAYS_FROM = 14;
const NOTES_SHOWN = 10;

const Fact: React.FC<{figure: string; label: string}> = ({figure, label}) => {
  const colors = useThemeColors();
  return (
    <View style={styles.fact} accessible accessibilityLabel={[label, figure].join(', ')}>
      <PrimaryText token="body" weight="semibold" variant="number" color={colors.onHero}>
        {figure}
      </PrimaryText>
      <PrimaryText token="micro" color={colors.onHeroQuiet}>
        {label}
      </PrimaryText>
    </View>
  );
};

/** "Reminder at 20:00", with its weekdays when it is not every day. */
const useReminderWords = () => {
  const {t} = useTranslation();
  const first = weekStartOffset(usePreference(weekStartPreference));
  return ({habit, today}: HabitPage): string | null => {
    if (habit.reminderMinute === null) {
      return null;
    }
    const time = formatDisplayDate(new Date(momentOfMinute(today, habit.reminderMinute)), 'time');
    if (habit.reminderDays === EVERY_DAY) {
      return t('habits.remindsAt', {time});
    }
    const short = getWeekdayShortNames();
    const days = weekFrom(first)
      .filter(weekday => hasWeekday(habit.reminderDays, weekday))
      .map(weekday => short[weekday])
      .join(', ');
    return t('habits.remindsAtOn', {time, days});
  };
};

const HabitBody: React.FC<{page: HabitPage}> = ({page}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const {rhythm, amount, markWords} = useHabitWords();
  const reminderWords = useReminderWords();
  const {tap, openDay} = useHabitTicking();
  const {habit, days, said, today, strength, strengthBefore, best, current} = page;
  const percent = formatPercent(strength * 100);
  const change = Math.round(strength * 100) - Math.round((strengthBefore ?? 0) * 100);
  const before = formatPercent((strengthBefore ?? 0) * 100);
  const note =
    days === null
      ? t('habits.strengthNone')
      : strengthBefore === null
        ? t('habits.strengthYoung')
        : change > 0
          ? t('habits.strengthUp', {before})
          : change < 0
            ? t('habits.strengthDown', {before})
            : t('habits.strengthSame');
  const reminder = reminderWords(page);
  const [allNotes, setAllNotes] = useState(false);
  const edit = () => navigate('HabitFormScreen', {habitId: habit.id});
  return (
    <PrimaryView colors={colors} useBottomPadding={false}>
      <AppBar
        variant="pushed"
        title={habit.title}
        onBack={goBack}
        trailing={
          <IconButton icon="pencil" onPress={edit} accessibilityLabel={t('habits.editTitle')} testID="edit-habit" />
        }
      />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={gs.pb80} testID="habit-scroll">
        <PrimaryText token="meta" color={colors.secondaryText} style={styles.rhythm}>
          {[rhythm(habit), reminder, habit.archivedAt === null ? null : t('habits.isArchived')]
            .filter(Boolean)
            .join(' · ')}
        </PrimaryText>
        <HeroCard label={t('habits.strengthLabel')} figure={percent} note={note} testID="habit-hero">
          <View style={styles.facts}>
            <Fact figure={t('habits.daysCount', {count: current?.length ?? 0})} label={t('habits.currentStreak')} />
            <Fact figure={t('habits.timesCount', {count: page.timesDone})} label={t('habits.inAll')} />
            {habit.kind === 'number' ? (
              <Fact figure={amount(page.amount, habit.unit)} label={t('habits.amountInAll')} />
            ) : null}
          </View>
        </HeroCard>
        <HintDisclosure id="habits.strength" text={t('habits.strengthMeans')} />

        <SectionHeader title={t('habits.daysHeading')} />
        <HabitMonth habit={habit} days={days} said={said} today={today} onTap={tap} onOpenDay={openDay} />
        <View style={styles.hint}>
          <HintDisclosure id="habits.tap" text={t('habits.tapHint')} />
        </View>

        {days ? (
          <>
            <StrengthChart days={days} scores={page.scores} color={habit.color} />
            <HistoryChart habit={habit} days={days} today={today} />
            {best.length > 0 ? (
              <BestStreaks streaks={best} current={current} color={habit.color} today={today} />
            ) : null}
            {days.marks.length >= WEEKDAYS_FROM ? <WeekdayChart habit={habit} days={days} /> : null}
          </>
        ) : null}

        {habit.note || page.notes.length > 0 ? (
          <>
            <SectionHeader title={t('habits.notesHeading')} />
            <View style={[gs.roundedCard, styles.notes, {backgroundColor: colors.containerColor}]}>
              {habit.note ? <PrimaryText token="body">{habit.note}</PrimaryText> : null}
              {(allNotes ? page.notes : page.notes.slice(0, NOTES_SHOWN)).map(entry => (
                <Pressable
                  key={entry.id}
                  onPress={() => openDay(habit, entry.day, entry)}
                  accessibilityRole="button"
                  style={({pressed}) => [gs.minTouch, pressed ? styles.pressed : undefined]}>
                  <PrimaryText token="body">{entry.note}</PrimaryText>
                  <PrimaryText token="meta" color={colors.secondaryText}>
                    {[formatDisplayDate(entry.day, 'date'), markWords(habit, entry.state, entry)].join(' · ')}
                  </PrimaryText>
                </Pressable>
              ))}
            </View>
            <ShowAll
              total={page.notes.length}
              few={NOTES_SHOWN}
              all={allNotes}
              onToggle={() => setAllNotes(all => !all)}
            />
          </>
        ) : null}
      </ScrollView>
    </PrimaryView>
  );
};

/** One habit: its strength, its days to change, and what they add up to. */
export const HabitScreen: React.FC = () => {
  const {habitId} = useRoute<RouteProp<HomeStackParamList, 'HabitScreen'>>().params;
  const state = useHabitPage(habitId);
  const wasThere = useRef(false);
  useEffect(() => {
    if (state.status === 'ready') {
      wasThere.current = true;
    } else if (state.status === 'missing' && wasThere.current) {
      // Deleted from its form: there is nothing left to come back to.
      goBack();
    }
  }, [state.status]);
  return <RecordGate state={state}>{page => <HabitBody page={page} />}</RecordGate>;
};

const styles = StyleSheet.create({
  rhythm: {marginBottom: SPACE.md},
  facts: {flexDirection: 'row', flexWrap: 'wrap', columnGap: SPACE.xl, rowGap: SPACE.sm},
  fact: {flexShrink: 1},
  hint: {marginTop: SPACE.sm},
  notes: {padding: SPACE.lg, gap: SPACE.md},
  pressed: {opacity: 0.6},
});
