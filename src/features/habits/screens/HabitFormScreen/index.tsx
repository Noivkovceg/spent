import React, {useCallback} from 'react';
import {StyleSheet, View} from 'react-native';
import {useRoute, type RouteProp} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';
import {SheetManager} from 'react-native-actions-sheet';
import {getHabitById} from '../../../../data/services/habitService';
import type {Bound, HabitData, HabitKind, TimerLink} from '../../../../domain/habits';
import {logRejection} from '../../../../platform/errorLog';
import {goBack} from '../../../../platform/navigationUtils';
import type {HomeStackParamList} from '../../../../navigation/types';
import {CustomInput} from '../../../../ui/atoms/CustomInput';
import {FormScroll} from '../../../../ui/atoms/FormScroll';
import {PrimaryButton} from '../../../../ui/atoms/PrimaryButton';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {CategoryField} from '../../../../ui/molecules/CategoryField';
import {ChoiceChips} from '../../../../ui/molecules/ChoiceChips';
import {ListSection} from '../../../../ui/molecules/ListSection';
import {PickerField} from '../../../../ui/molecules/PickerField';
import {RecordGate} from '../../../../ui/molecules/RecordGate';
import {RowTile} from '../../../../ui/molecules/Row';
import {ToggleRow} from '../../../../ui/molecules/ToggleRow';
import {useDiscardGuard} from '../../../../ui/hooks/useDiscardGuard';
import {useLargeText} from '../../../../ui/hooks/useLargeText';
import {useRecord} from '../../../../ui/hooks/useRecord';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {RADIUS, SPACE, gs} from '../../../../ui/globalStyles';
import {RhythmFields} from '../../components/RhythmFields';
import {TimeOfDayField} from '../../components/TimeOfDayField';
import {WeekdayChips} from '../../components/WeekdayChips';
import {NOTE_MAX, TITLE_MAX} from '../../habitInput';
import {useHabitForm} from '../../hooks/useHabitForm';

/** Eight in the evening: when most days can say whether it was done. */
const REMIND_AT = 20 * 60;

const HabitForm: React.FC<{habit: HabitData | null}> = ({habit}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const stacked = useLargeText();
  const {draft, set, setKind, category, problem, archived, save, archive, remove} = useHabitForm(habit);
  useDiscardGuard({...draft, category: category.categoryId});
  const isNumber = draft.kind === 'number';

  const pickIcon = useCallback(() => {
    logRejection(
      SheetManager.show('icon-picker-sheet', {
        payload: {
          selectedIcon: draft.icon,
          onSelect: icon => {
            set({icon});
            void SheetManager.hide('icon-picker-sheet');
          },
        },
      }),
    );
  }, [draft.icon, set]);
  const pickColor = useCallback(() => {
    logRejection(
      SheetManager.show('color-picker-sheet', {
        payload: {
          selectedColor: draft.color,
          onSelect: color => {
            set({color});
            void SheetManager.hide('color-picker-sheet');
          },
        },
      }),
    );
  }, [draft.color, set]);

  const heading = (words: string) => (
    <PrimaryText token="meta" color={colors.secondaryText} style={styles.heading}>
      {words}
    </PrimaryText>
  );
  const help = (words: string) => (
    <PrimaryText token="meta" color={colors.secondaryText} style={styles.help}>
      {words}
    </PrimaryText>
  );

  return (
    <PrimaryView colors={colors}>
      <AppBar
        variant="form"
        title={habit ? t('habits.editTitle') : t('habits.add')}
        leading="back"
        onLeading={() => goBack()}
      />
      <FormScroll
        footer={
          <PrimaryButton
            onPress={() => logRejection(save())}
            colors={colors}
            buttonTitle={t('common.save')}
            disabled={problem !== null}
          />
        }>
        <CustomInput
          colors={colors}
          input={draft.title}
          setInput={title => set({title})}
          label={t('habits.nameLabel')}
          placeholder={t('habits.namePlaceholder')}
          autoCapitalize="sentences"
          autoFocus={habit === null}
          maxLength={TITLE_MAX}
          testID="habit-title"
        />

        <View style={[stacked ? undefined : gs.row, styles.pair]}>
          <PickerField
            label={t('habits.iconLabel')}
            value={t('common.change')}
            onPress={pickIcon}
            leading={<RowTile dynamicIcon={draft.icon} tint={draft.color} />}
            style={stacked ? undefined : gs.flex1}
            testID="habit-icon"
          />
          <PickerField
            label={t('habits.colorLabel')}
            value={t('common.change')}
            onPress={pickColor}
            leading={<View style={[styles.swatch, {backgroundColor: draft.color}]} />}
            style={stacked ? undefined : gs.flex1}
            testID="habit-color"
          />
        </View>

        {heading(t('habits.kindLabel'))}
        <ChoiceChips<HabitKind>
          choices={[
            {key: 'yesNo', label: t('habits.kindYesNo')},
            {key: 'number', label: t('habits.kindNumber')},
          ]}
          value={draft.kind}
          onChange={setKind}
        />
        {isNumber ? (
          <>
            <ChoiceChips<Bound>
              choices={[
                {key: 'atLeast', label: t('habits.atLeast')},
                {key: 'atMost', label: t('habits.atMost')},
              ]}
              value={draft.targetKind}
              onChange={targetKind => set({targetKind})}
            />
            <View style={styles.pairTop}>
              <View style={gs.flex1}>
                <CustomInput
                  colors={colors}
                  input={draft.target}
                  setInput={target => set({target})}
                  label={t('habits.targetLabel')}
                  keyboardType="decimal-pad"
                  maxLength={9}
                  testID="habit-target"
                />
              </View>
              <View style={styles.unit}>
                <CustomInput
                  colors={colors}
                  input={draft.unit}
                  setInput={unit => set({unit})}
                  label={t('habits.unitLabel')}
                  placeholder={t('habits.unitPlaceholder')}
                  autoCapitalize="none"
                  maxLength={20}
                  testID="habit-unit"
                />
              </View>
            </View>
          </>
        ) : null}

        <RhythmFields draft={draft} onChange={set} />

        <ListSection title={t('habits.reminderHeading')}>
          <ToggleRow
            icon="bell"
            title={t('habits.remindMe')}
            value={draft.reminderMinute !== null}
            onValueChange={on => set({reminderMinute: on ? REMIND_AT : null})}
            testID="habit-remind"
          />
        </ListSection>
        {draft.reminderMinute !== null ? (
          <View style={styles.under}>
            <TimeOfDayField
              label={t('habits.reminderTime')}
              value={draft.reminderMinute}
              onChange={reminderMinute => set({reminderMinute})}
              testID="habit-reminder-time"
            />
            {heading(t('habits.reminderDays'))}
            <WeekdayChips value={draft.reminderDays} onChange={reminderDays => set({reminderDays})} />
            {problem === 'noWeekday' ? help(t('habits.pickAWeekday')) : null}
            <View style={styles.gap}>
              <CustomInput
                colors={colors}
                input={draft.question}
                setInput={question => set({question})}
                label={t('habits.questionLabel')}
                placeholder={t('habits.reminderQuestion')}
                autoCapitalize="sentences"
                maxLength={120}
                testID="habit-question"
              />
            </View>
          </View>
        ) : null}

        <CategoryField
          categories={category.categories}
          selected={category.selected}
          fromHistory={category.fromHistory}
          onSelect={category.toggle}
        />

        <ListSection title={t('habits.timerHeading')}>
          <ToggleRow
            icon="timer"
            title={isNumber ? t('habits.countByTimer') : t('habits.tickByTimer')}
            value={draft.timerBy !== 'none'}
            onValueChange={on => set({timerBy: on ? 'title' : 'none'})}
            testID="habit-timer"
          />
        </ListSection>
        {draft.timerBy !== 'none' ? (
          <View style={styles.under}>
            <ChoiceChips<TimerLink>
              choices={[
                {key: 'title', label: t('habits.timerByTitle')},
                {key: 'category', label: t('habits.timerByCategory')},
              ]}
              value={draft.timerBy}
              onChange={timerBy => set({timerBy})}
            />
            {draft.timerBy === 'title' ? (
              <CustomInput
                colors={colors}
                input={draft.timerTitle}
                setInput={timerTitle => set({timerTitle})}
                label={t('habits.timerTitleLabel')}
                placeholder={draft.title.trim() || t('habits.nameLabel')}
                autoCapitalize="sentences"
                maxLength={TITLE_MAX}
                testID="habit-timer-title"
              />
            ) : (
              help(
                category.selected
                  ? t('habits.timerCategoryIs', {name: category.selected.name})
                  : t('habits.timerCategoryMissing'),
              )
            )}
            {isNumber ? (
              help(t('habits.timerFillsMinutes'))
            ) : (
              <View style={styles.gap}>
                <CustomInput
                  colors={colors}
                  input={draft.timerMinutes}
                  setInput={timerMinutes => set({timerMinutes})}
                  label={t('habits.timerMinutesLabel')}
                  keyboardType="number-pad"
                  maxLength={4}
                  externalError={problem === 'noMinutes' ? t('habits.minutesMissing') : undefined}
                  testID="habit-timer-minutes"
                />
              </View>
            )}
          </View>
        ) : null}

        <View style={styles.gap}>
          <CustomInput
            colors={colors}
            input={draft.takesMinutes}
            setInput={takesMinutes => set({takesMinutes})}
            label={t('habits.takesLabel')}
            keyboardType="number-pad"
            maxLength={4}
            testID="habit-takes"
          />
          {help(t('habits.takesHint'))}
        </View>
        <View style={styles.gap}>
          <CustomInput
            colors={colors}
            input={draft.note}
            setInput={note => set({note})}
            label={t('habits.noteLabel')}
            placeholder={t('habits.notePlaceholder')}
            autoCapitalize="sentences"
            multiline
            maxLength={NOTE_MAX}
            testID="habit-note"
          />
        </View>

        {habit ? (
          <View style={styles.remove}>
            <PrimaryButton
              onPress={() => logRejection(archive())}
              colors={colors}
              buttonTitle={archived ? t('habits.bringBack') : t('habits.archive')}
              variant="secondary"
              icon="archive"
            />
            {archived ? null : help(t('habits.archiveHint'))}
            <PrimaryButton
              onPress={() => logRejection(remove())}
              colors={colors}
              buttonTitle={t('habits.delete')}
              variant="dangerText"
              icon="trash-2"
            />
          </View>
        ) : null}
      </FormScroll>
    </PrimaryView>
  );
};

const SavedHabit: React.FC<{habitId: string}> = ({habitId}) => {
  const state = useRecord(habitId, getHabitById);
  return <RecordGate state={state}>{habit => <HabitForm habit={habit} />}</RecordGate>;
};

/** A new habit, or changes to one: what it is, how often, its reminder, and the timers that tick it. */
export const HabitFormScreen: React.FC = () => {
  const params = useRoute<RouteProp<HomeStackParamList, 'HabitFormScreen'>>().params;
  return params?.habitId ? <SavedHabit habitId={params.habitId} /> : <HabitForm habit={null} />;
};

const styles = StyleSheet.create({
  heading: {marginTop: SPACE.md, marginBottom: 6},
  help: {marginTop: 6},
  gap: {marginTop: SPACE.md},
  pair: {gap: SPACE.sm, marginTop: SPACE.md},
  pairTop: {flexDirection: 'row', gap: SPACE.sm},
  unit: {flex: 1.6},
  swatch: {width: 28, height: 28, borderRadius: RADIUS.full},
  under: {marginTop: SPACE.md},
  remove: {marginTop: SPACE.xl, gap: SPACE.sm},
});
