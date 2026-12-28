import React, {useCallback} from 'react';
import {StyleSheet, View} from 'react-native';
import {useRoute, type RouteProp} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';
import {getTimeGoals} from '../../../../data/services/goalService';
import type {TimeGoalData} from '../../../../domain/goals';
import {MINUTE_MS} from '../../../../domain/time';
import {expenseDescriptionSchema} from '../../../../i18n/validationSchema';
import type {HomeStackParamList} from '../../../../navigation/types';
import {logRejection} from '../../../../platform/errorLog';
import {goBack} from '../../../../platform/navigationUtils';
import {useAppSelector} from '../../../../store/hooks';
import {selectUserId} from '../../../../store/slices/userIdSlice';
import {FormScroll} from '../../../../ui/atoms/FormScroll';
import {PrimaryButton} from '../../../../ui/atoms/PrimaryButton';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {FormPart} from '../../../../ui/molecules/FormPart';
import {RecordGate} from '../../../../ui/molecules/RecordGate';
import {useDiscardGuard} from '../../../../ui/hooks/useDiscardGuard';
import {useFormatDuration} from '../../../../ui/hooks/useFormatDuration';
import {useRecord} from '../../../../ui/hooks/useRecord';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {RADIUS, SPACE} from '../../../../ui/globalStyles';
import {DirectionField} from '../../components/DirectionField';
import {SubjectField} from '../../components/SubjectField';
import {TargetStepper} from '../../components/TargetStepper';
import {useTimeGoalForm} from '../../hooks/useTimeGoalForm';

const TimeGoalForm: React.FC<{goal: TimeGoalData | null}> = ({goal}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatDuration = useFormatDuration();
  const form = useTimeGoalForm(goal);
  useDiscardGuard({
    about: form.about,
    title: form.title,
    category: form.category?.id ?? null,
    kind: form.kind,
    minutes: form.chosenMinutes,
  });
  return (
    <PrimaryView colors={colors}>
      <AppBar
        variant="form"
        title={goal ? t('review.changeTimeGoal') : t('review.addTimeGoal')}
        leading="back"
        onLeading={() => goBack()}
      />
      <FormScroll
        footer={
          <PrimaryButton
            colors={colors}
            buttonTitle={goal ? t('common.save') : t('review.saveGoal')}
            onPress={() => logRejection(form.save())}
            disabled={!form.named || !expenseDescriptionSchema.isValid(form.title)}
          />
        }>
        <FormPart label={t('review.about')}>
          <SubjectField
            about={form.about}
            onAbout={form.setAbout}
            title={form.title}
            onTitle={form.setTitle}
            suggestions={form.suggestions}
            categories={form.categories}
            category={form.category}
            onCategory={form.setCategoryId}
          />
        </FormPart>
        <FormPart label={t('review.howMuchAWeek')}>
          <View style={styles.direction}>
            <DirectionField value={form.kind} onChange={form.chooseKind} />
          </View>
          <TargetStepper
            figure={formatDuration(form.minutes * MINUTE_MS)}
            onStep={form.step}
            fewerLabel={t('review.lessTime')}
            moreLabel={t('review.moreTime')}
          />
        </FormPart>
        {form.lately === null ? null : (
          <View style={[styles.lately, {backgroundColor: colors.accentSoft}]} accessible testID="goal-lately">
            <PrimaryText token="body" color={colors.onAccentSoft}>
              {form.lately === 0
                ? t('review.notLately')
                : t('review.lately', {length: formatDuration(form.lately * MINUTE_MS)})}
            </PrimaryText>
          </View>
        )}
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

const SavedTimeGoal: React.FC<{goalId: string}> = ({goalId}) => {
  const userId = useAppSelector(selectUserId);
  const load = useCallback(
    async (id: string) => (await getTimeGoals(userId)).find(goal => goal.id === id) ?? null,
    [userId],
  );
  const state = useRecord(goalId, load);
  return <RecordGate state={state}>{goal => <TimeGoalForm goal={goal} />}</RecordGate>;
};

/** So much time a week for something, at least or at most. */
export const TimeGoalScreen = () => {
  const goalId = useRoute<RouteProp<HomeStackParamList, 'TimeGoalScreen'>>().params?.goalId;
  return goalId ? <SavedTimeGoal goalId={goalId} /> : <TimeGoalForm goal={null} />;
};

const styles = StyleSheet.create({
  direction: {marginBottom: SPACE.md},
  lately: {borderRadius: RADIUS.card, padding: SPACE.lg, marginTop: SPACE.xl},
  remove: {marginTop: SPACE.xl},
});
