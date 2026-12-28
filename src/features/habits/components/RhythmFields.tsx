import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {Stepper} from '../../../ui/atoms/Stepper';
import {ChoiceChips} from '../../../ui/molecules/ChoiceChips';
import {SPACE, gs} from '../../../ui/globalStyles';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {MOST_DAYS, NUMBER_RHYTHMS, YES_NO_RHYTHMS, withRhythm, type HabitDraft, type Rhythm} from '../habitForm';

interface RhythmFieldsProps {
  draft: Pick<HabitDraft, 'kind' | 'rhythm' | 'times' | 'days'>;
  onChange: (patch: Partial<HabitDraft>) => void;
}

const WEEK = 7;

const Count: React.FC<{label: string; children: React.ReactNode}> = ({label, children}) => (
  <View style={styles.count}>
    {/* The stepper says the same words as its value. */}
    <View style={gs.flex1} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <PrimaryText token="body">{label}</PrimaryText>
    </View>
    {children}
  </View>
);

/** How often: every day, some days a week, once every so many days, or so many times in so many. */
export const RhythmFields: React.FC<RhythmFieldsProps> = ({draft, onChange}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const {kind, rhythm, times, days} = draft;
  const isNumber = kind === 'number';
  const names: Record<Rhythm, string> = {
    daily: isNumber ? t('habits.overADay') : t('habits.everyDay'),
    week: isNumber ? t('habits.overAWeek') : t('habits.someDaysAWeek'),
    month: t('habits.overAMonth'),
    every: isNumber ? t('habits.overSomeDays') : t('habits.everyFewDays'),
    times: t('habits.aFewTimes'),
  };
  const timesInWeek = Math.min(times, WEEK - 1);
  const daysWords = isNumber
    ? t('habits.withinDays', {count: days})
    : rhythm === 'every'
      ? t('habits.everyDays', {count: days})
      : t('habits.withinDays', {count: days});
  return (
    <>
      <PrimaryText token="meta" color={colors.secondaryText} style={styles.heading}>
        {isNumber ? t('habits.overLabel') : t('habits.howOften')}
      </PrimaryText>
      <ChoiceChips<Rhythm>
        choices={(isNumber ? NUMBER_RHYTHMS : YES_NO_RHYTHMS).map(key => ({key, label: names[key]}))}
        value={rhythm}
        onChange={next => onChange(withRhythm(draft, next))}
      />
      {!isNumber && rhythm === 'week' ? (
        <Count label={t('habits.timesAWeek', {count: timesInWeek})}>
          <Stepper
            value={timesInWeek}
            min={1}
            max={WEEK - 1}
            onChange={next => onChange({times: next})}
            label={t('habits.timesAWeek', {count: timesInWeek})}
            fewerLabel={t('habits.fewerTimes')}
            moreLabel={t('habits.moreTimes')}
          />
        </Count>
      ) : null}
      {rhythm === 'times' ? (
        <Count label={t('habits.timesCount', {count: times})}>
          <Stepper
            value={times}
            min={1}
            max={Math.max(1, days - 1)}
            onChange={next => onChange({times: next})}
            label={t('habits.timesCount', {count: times})}
            fewerLabel={t('habits.fewerTimes')}
            moreLabel={t('habits.moreTimes')}
          />
        </Count>
      ) : null}
      {rhythm === 'every' || rhythm === 'times' ? (
        <Count label={daysWords}>
          <Stepper
            value={days}
            min={2}
            max={MOST_DAYS}
            onChange={next =>
              onChange(rhythm === 'times' ? {days: next, times: Math.min(times, next - 1)} : {days: next})
            }
            label={daysWords}
            fewerLabel={t('habits.fewerDays')}
            moreLabel={t('habits.moreDays')}
          />
        </Count>
      ) : null}
    </>
  );
};

const styles = StyleSheet.create({
  heading: {marginTop: SPACE.md, marginBottom: 6},
  count: {flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, marginTop: -SPACE.sm, marginBottom: SPACE.md},
});
