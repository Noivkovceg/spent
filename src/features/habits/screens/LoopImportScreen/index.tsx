import React from 'react';
import {ActivityIndicator, ScrollView, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {logRejection} from '../../../../platform/errorLog';
import {goBack} from '../../../../platform/navigationUtils';
import {Icon} from '../../../../ui/atoms/Icons';
import {PrimaryButton} from '../../../../ui/atoms/PrimaryButton';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {ListSection} from '../../../../ui/molecules/ListSection';
import {Row} from '../../../../ui/molecules/Row';
import {SPACE, gs} from '../../../../ui/globalStyles';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {useHabitWords} from '../../hooks/useHabitWords';
import {useLoopImport} from '../../hooks/useLoopImport';

/** Brings the habits and their history over from Loop Habit Tracker. */
export const LoopImportScreen: React.FC = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const {rhythm} = useHabitWords();
  const {state, choose, bring} = useLoopImport();
  const steps = [t('habits.loopStepOpen'), t('habits.loopStepExport'), t('habits.loopStepChoose')];
  return (
    <PrimaryView colors={colors}>
      <AppBar variant="pushed" title={t('habits.import')} onBack={goBack} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={gs.pb20}>
        {state.step === 'choose' || state.step === 'reading' ? (
          <View style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
            <PrimaryText token="body">{t('habits.loopIntro')}</PrimaryText>
            {steps.map((step, i) => (
              <View key={step} style={styles.step} accessible>
                <View style={[styles.number, {backgroundColor: colors.controlFill}]}>
                  <PrimaryText token="meta" weight="semibold" variant="number" maxFontSizeMultiplier={1.3}>
                    {String(i + 1)}
                  </PrimaryText>
                </View>
                <PrimaryText token="body" style={gs.flex1}>
                  {step}
                </PrimaryText>
              </View>
            ))}
            {state.step === 'choose' && state.refusal ? (
              <View testID="import-refusal">
                <PrimaryText token="meta" color={colors.error} accessibilityLiveRegion="polite">
                  {state.refusal}
                </PrimaryText>
              </View>
            ) : null}
          </View>
        ) : null}

        {state.step === 'found' || state.step === 'bringing' ? (
          <>
            <PrimaryText token="barTitle" accessibilityLiveRegion="polite">
              {t('habits.foundHabits', {count: state.found.length})}
            </PrimaryText>
            <PrimaryText token="body" color={colors.secondaryText} style={styles.under}>
              {t('habits.foundDays', {count: state.days})}
            </PrimaryText>
            <ListSection>
              {state.found.map(({key, habit, known}) => (
                <Row
                  key={key}
                  dynamicIcon="target"
                  tint={habit.fields.color}
                  title={habit.fields.title}
                  subtitle={
                    known ? t('habits.alreadyHere') : habit.archived ? t('habits.isArchived') : rhythm(habit.fields)
                  }
                  value={t('habits.daysCount', {count: habit.days.length})}
                />
              ))}
            </ListSection>
          </>
        ) : null}

        {state.step === 'done' ? (
          <View
            style={[gs.roundedCard, styles.card, styles.done, {backgroundColor: colors.containerColor}]}
            testID="import-done">
            <Icon name="check" size={32} color={colors.accent} />
            <PrimaryText token="barTitle" accessibilityLiveRegion="polite" style={gs.textCenter}>
              {state.brought.habits === 0 && state.brought.days === 0
                ? t('habits.broughtNothing')
                : t('habits.broughtHabits', {count: state.brought.habits})}
            </PrimaryText>
            {state.brought.days > 0 ? (
              <PrimaryText token="body" color={colors.secondaryText} style={gs.textCenter}>
                {t('habits.broughtDays', {count: state.brought.days})}
              </PrimaryText>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
      <View style={styles.actions}>
        {state.step === 'reading' || state.step === 'bringing' ? (
          <View
            style={styles.working}
            accessible
            accessibilityLabel={t('habits.working')}
            accessibilityRole="progressbar">
            <ActivityIndicator color={colors.accent} />
          </View>
        ) : state.step === 'done' ? (
          <PrimaryButton onPress={() => goBack()} colors={colors} buttonTitle={t('habits.importClose')} />
        ) : state.step === 'found' ? (
          <>
            <PrimaryButton onPress={() => logRejection(bring())} colors={colors} buttonTitle={t('habits.bringIn')} />
            <PrimaryButton
              onPress={() => logRejection(choose())}
              colors={colors}
              buttonTitle={t('habits.otherFile')}
              variant="ghost"
            />
          </>
        ) : (
          <PrimaryButton
            onPress={() => logRejection(choose())}
            colors={colors}
            buttonTitle={t('habits.chooseFile')}
            icon="folder-open"
          />
        )}
      </View>
    </PrimaryView>
  );
};

const styles = StyleSheet.create({
  card: {padding: SPACE.lg, gap: SPACE.md},
  step: {flexDirection: 'row', gap: SPACE.md, alignItems: 'center'},
  number: {width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center'},
  under: {marginTop: SPACE.xs, marginBottom: SPACE.md},
  done: {alignItems: 'center'},
  actions: {gap: SPACE.sm, paddingVertical: SPACE.md},
  working: {minHeight: 52, alignItems: 'center', justifyContent: 'center'},
});
