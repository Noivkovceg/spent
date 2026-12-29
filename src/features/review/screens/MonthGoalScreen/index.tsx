import React, {useCallback} from 'react';
import {StyleSheet, View} from 'react-native';
import {useRoute, type RouteProp} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';
import {getMonthGoals} from '../../../../data/services/goalService';
import {GOAL_KINDS, type GoalKind, type MonthGoalData} from '../../../../domain/goals';
import {expenseDescriptionSchema} from '../../../../i18n/validationSchema';
import type {HomeStackParamList} from '../../../../navigation/types';
import {logRejection} from '../../../../platform/errorLog';
import {goBack} from '../../../../platform/navigationUtils';
import {formatPercent} from '../../../../platform/numberFormat';
import {useAppSelector} from '../../../../store/hooks';
import {selectUserId} from '../../../../store/slices/userIdSlice';
import {AmountInput} from '../../../../ui/atoms/AmountInput';
import {CustomInput} from '../../../../ui/atoms/CustomInput';
import {FormScroll} from '../../../../ui/atoms/FormScroll';
import {PrimaryButton} from '../../../../ui/atoms/PrimaryButton';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {ChoiceChips} from '../../../../ui/molecules/ChoiceChips';
import {FormPart} from '../../../../ui/molecules/FormPart';
import {RecordGate} from '../../../../ui/molecules/RecordGate';
import {useDiscardGuard} from '../../../../ui/hooks/useDiscardGuard';
import {useMonthPeriod} from '../../../../ui/hooks/useMonthStartDay';
import {monthTitleOf} from '../../../../ui/hooks/useMonthView';
import {useRecord} from '../../../../ui/hooks/useRecord';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {RADIUS, SPACE, gs} from '../../../../ui/globalStyles';
import {DirectionField} from '../../components/DirectionField';
import {SubjectField} from '../../components/SubjectField';
import {TargetStepper} from '../../components/TargetStepper';
import {togetherSentence} from '../../findingText';
import {figureWords} from '../../goalText';
import {useMonthGoalForm, type GoalOpening} from '../../hooks/useMonthGoalForm';
import {useSay} from '../../hooks/useSay';

const KIND_LABELS = {
  money: 'review.kindMoney',
  count: 'review.kindCount',
  time: 'review.kindTime',
  screen: 'screenTime.title',
  habit: 'review.kindHabit',
  words: 'review.kindWords',
} as const satisfies Record<GoalKind, string>;

/** Own words stay one line on Today. */
const MOST_WORDS = 100;

const GoalForm: React.FC<{month: string; goal: MonthGoalData | null; opening: GoalOpening}> = ({
  month,
  goal,
  opening,
}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const say = useSay();
  const form = useMonthGoalForm(month, goal, opening);
  const {kind, last} = form;
  const monthName = monthTitleOf(useMonthPeriod(month)).shown;
  useDiscardGuard({
    kind,
    about: form.about,
    title: form.title,
    words: form.words,
    category: form.category?.id ?? null,
    habit: form.habitId,
    app: form.app,
    chosen: form.touched,
  });

  const lastName = last ? monthTitleOf(last.period).shown : '';
  const lastWords = (): string | null => {
    if (!last) {
      return null;
    }
    const nothing = t('review.lastNothing', {month: lastName});
    switch (kind) {
      case 'money':
      case 'count':
        return last.times === 0 && last.spent === 0
          ? nothing
          : last.spent === 0
            ? t('review.lastCount', {month: lastName, times: t('review.times', {count: last.times})})
            : t('review.lastTimes', {
                month: lastName,
                times: t('review.times', {count: last.times}),
                spent: say.amount(last.spent),
              });
      case 'time':
        return last.ms === 0 ? nothing : t('review.lastTime', {month: lastName, length: say.length(last.ms)});
      case 'screen':
        return last.value === 0
          ? nothing
          : t('review.lastTime', {month: lastName, length: figureWords(kind, last.value, say)});
      case 'habit':
        return last.value === 0
          ? nothing
          : t('review.lastHabit', {month: lastName, percent: formatPercent(last.value)});
      case 'words':
        return null;
    }
  };
  const lately = lastWords();
  const steps =
    kind === 'count'
      ? {fewerLabel: t('review.fewerTimes'), moreLabel: t('review.moreTimes')}
      : kind === 'time'
        ? {fewerLabel: t('review.lessTime'), moreLabel: t('review.moreTime')}
        : kind === 'screen'
          ? {fewerLabel: t('review.lessScreen'), moreLabel: t('review.moreScreen')}
          : {fewerLabel: t('review.lessKept'), moreLabel: t('review.moreKept')};

  return (
    <PrimaryView colors={colors}>
      <AppBar
        variant="form"
        title={goal ? t('review.changeGoal') : t('review.newGoal', {month: monthName})}
        leading="back"
        onLeading={() => goBack()}
      />
      <FormScroll
        footer={
          <PrimaryButton
            colors={colors}
            buttonTitle={goal ? t('common.save') : t('review.saveGoal')}
            onPress={() => logRejection(form.save())}
            disabled={!form.isComplete || !expenseDescriptionSchema.isValid(form.title)}
          />
        }>
        <FormPart label={t('review.measure')}>
          <ChoiceChips<GoalKind>
            choices={GOAL_KINDS.map(key => ({key, label: t(KIND_LABELS[key])}))}
            value={kind}
            onChange={form.chooseKind}
          />
        </FormPart>

        {kind === 'words' ? (
          <CustomInput
            colors={colors}
            input={form.words}
            setInput={form.setWords}
            label={t('review.wordsLabel')}
            placeholder={t('review.wordsHint')}
            autoCapitalize="sentences"
            maxLength={MOST_WORDS}
            testID="goal-words"
          />
        ) : kind === 'screen' ? (
          <FormPart label={t('review.about')}>
            <ChoiceChips<string>
              choices={[{key: '', label: t('review.wholePhone')}, ...form.apps.map(name => ({key: name, label: name}))]}
              value={form.app}
              onChange={form.chooseApp}
            />
          </FormPart>
        ) : kind === 'habit' ? (
          <FormPart label={t('review.pickHabit')}>
            {form.habits.length > 0 ? (
              <ChoiceChips<string | null>
                choices={form.habits.map(habit => ({key: habit.id, label: habit.title}))}
                value={form.habitId}
                onChange={id => {
                  if (id !== null) {
                    form.chooseHabit(id);
                  }
                }}
              />
            ) : form.habitsKnown ? (
              <PrimaryText token="body" color={colors.secondaryText}>
                {t('review.noHabits')}
              </PrimaryText>
            ) : null}
          </FormPart>
        ) : (
          <FormPart label={t('review.about')}>
            <SubjectField
              about={form.about}
              onAbout={form.chooseAbout}
              title={form.title}
              onTitle={form.changeTitle}
              suggestions={form.suggestions}
              categories={form.categories}
              category={form.category}
              onCategory={form.chooseCategory}
            />
          </FormPart>
        )}

        {kind !== 'words' && form.named ? (
          <FormPart label={t('review.targetLabel')}>
            {kind === 'habit' ? null : (
              <View style={styles.direction}>
                <DirectionField value={form.direction} onChange={form.chooseDirection} />
              </View>
            )}
            {kind === 'money' ? (
              <AmountInput
                value={form.amount}
                onChangeText={form.changeAmount}
                accessibilityLabel={t('review.targetLabel')}
                selectTextOnFocus
                testID="goal-amount"
              />
            ) : (
              <TargetStepper figure={figureWords(kind, form.target, say)} onStep={form.step} {...steps} />
            )}
          </FormPart>
        ) : null}

        {lately ? (
          <View style={[styles.lately, {backgroundColor: colors.accentSoft}]} accessible testID="goal-last">
            <PrimaryText token="body" color={colors.onAccentSoft}>
              {[lately, ...togetherSentence(last?.titles ?? [], say)].join(' ')}
            </PrimaryText>
            {form.saves === null ? null : (
              <PrimaryText token="body" weight="semibold" color={colors.onAccentSoft} style={gs.mt5}>
                {t('review.wouldSave', {amount: say.amount(form.saves)})}
              </PrimaryText>
            )}
          </View>
        ) : null}

        {goal ? (
          <View style={styles.remove}>
            <PrimaryButton
              colors={colors}
              buttonTitle={t('review.deleteGoal')}
              onPress={() => logRejection(form.remove())}
              variant="dangerText"
              icon="trash-2"
            />
          </View>
        ) : null}
      </FormScroll>
    </PrimaryView>
  );
};

const SavedGoal: React.FC<{month: string; goalId: string}> = ({month, goalId}) => {
  const userId = useAppSelector(selectUserId);
  const load = useCallback(
    async (id: string) => (await getMonthGoals(userId, month)).find(goal => goal.id === id) ?? null,
    [userId, month],
  );
  const state = useRecord(goalId, load);
  return <RecordGate state={state}>{goal => <GoalForm month={month} goal={goal} opening={{}} />}</RecordGate>;
};

/** One change to make in a month: what it is about, and how much of it. Filled in when the review found it. */
export const MonthGoalScreen = () => {
  const {month, goalId, ...opening} = useRoute<RouteProp<HomeStackParamList, 'MonthGoalScreen'>>().params;
  return goalId ? (
    <SavedGoal month={month} goalId={goalId} />
  ) : (
    <GoalForm month={month} goal={null} opening={opening} />
  );
};

const styles = StyleSheet.create({
  direction: {marginBottom: SPACE.md},
  lately: {borderRadius: RADIUS.card, padding: SPACE.lg, marginTop: SPACE.xl},
  remove: {marginTop: SPACE.xl},
});
